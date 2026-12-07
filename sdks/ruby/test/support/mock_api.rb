# frozen_string_literal: true

require "json"
require "json_schemer"
require "uri"

# The QRdx API, built from apps/app/public/openapi.json, as a Qrdx adapter.
#
# It checks every request against the document: the operation, the path, each query and header
# parameter, GET /qr's style, the JSON body against its schema, and which calls send the key. A
# request the document refuses raises MockAPI::InvalidRequest, which fails the test. It answers
# with the document's examples, or with what the test queued (+answer+, +fail_with+).
class MockAPI
  DOCUMENT_PATH = File.expand_path("../../../../apps/app/public/openapi.json", __dir__)
  BASE_URL = "https://api.qrdx.test/v1"
  BASE_PATH = URI(BASE_URL).path
  VERBS = %w[get post patch put delete].freeze

  # The content type of each GET /qr format and each barcode file type
  QR_TYPES = {
    "svg" => "image/svg+xml", "png" => "image/png", "webp" => "image/webp", "gif" => "image/gif",
    "bmp" => "image/bmp", "ico" => "image/vnd.microsoft.icon", "tiff" => "image/tiff",
    "tiff-cmyk" => "image/tiff", "eps" => "application/postscript"
  }.freeze
  BARCODE_TYPES = {
    "svg" => "image/svg+xml", "png" => "image/png", "jpg" => "image/jpeg", "webp" => "image/webp",
    "avif" => "image/avif", "bmp" => "image/bmp", "pdf" => "application/pdf", "eps" => "application/postscript"
  }.freeze

  # A request the document refuses.
  class InvalidRequest < StandardError; end

  # A request the mock accepted.
  Call = Data.define(:verb, :path, :query, :headers, :body, :operation_id) do
    def json
      body.nil? ? nil : JSON.parse(body)
    end
  end

  # One operation of the document.
  Operation = Data.define(:verb, :template, :spec, :path_parameters) do
    def id
      spec["operationId"]
    end

    def pattern
      Regexp.new("\\A#{template.gsub(/\{(\w+)\}/, '(?<\1>[^/]+)')}\\z")
    end

    def parameters
      (path_parameters + (spec["parameters"] || [])).map { |parameter| MockAPI.resolve(parameter) }
    end

    # The JSON pointer of this operation in the document
    def pointer
      "#/paths/#{MockAPI.escape(template)}/#{verb.downcase}"
    end
  end

  class << self
    def document
      @document ||= JSON.parse(File.read(DOCUMENT_PATH)).freeze
    end

    def openapi
      @openapi ||= JSONSchemer.openapi(document)
    end

    # A schemer for the schema at +pointer+ in the document, which may $ref the components.
    def schemer(pointer)
      @schemers ||= {}
      @schemers[pointer] ||= openapi.ref(pointer)
    end

    # A schemer for a parameter's own schema (they hold no $ref).
    def parameter_schemer(schema)
      @parameter_schemers ||= {}.compare_by_identity
      @parameter_schemers[schema] ||= JSONSchemer.schema(schema)
    end

    # The problems json_schemer finds in +value+, for the schema at +pointer+.
    def problems(pointer, value)
      schemer(pointer).validate(value).map { |error| error.fetch("error") }.first(5)
    end

    def operations
      @operations ||= begin
        all = document.fetch("paths").flat_map do |template, item|
          VERBS.filter_map do |verb|
            Operation.new(verb.upcase, template, item[verb], item["parameters"] || []) if item[verb]
          end
        end
        # Literal paths (/hooks/sample) before templates (/hooks/{id})
        all.sort_by { |operation| operation.template.count("{") }.freeze
      end
    end

    def operation(id)
      operations.find { |operation| operation.id == id } || raise(KeyError, "no operation #{id}")
    end

    # A JSON pointer segment: "~" and "/" escaped, then braces percent-encoded for the URI.
    def escape(segment)
      segment.gsub("~", "~0").gsub("/", "~1").gsub("{", "%7B").gsub("}", "%7D")
    end

    # Follows a $ref inside the document (one level is all the document uses here).
    def resolve(node)
      return node unless node.is_a?(Hash) && node.key?("$ref")

      node.fetch("$ref").delete_prefix("#/").split("/").reduce(document) do |part, key|
        part.fetch(key.gsub("~1", "/").gsub("~0", "~"))
      end
    end

    def load!
      document
      openapi
      operations
      self
    end
  end

  attr_reader :calls

  def initialize
    @calls = []
    @queue = []
    @mutex = Mutex.new
  end

  # Answers the next request with this status, JSON body (or raw body) and headers.
  def answer(status, json: nil, body: nil, headers: {})
    headers = { "content-type" => "application/json" }.merge(headers) unless json.nil?
    text = json.nil? ? body.to_s : JSON.generate(json)
    @mutex.synchronize { @queue << Qrdx::Response.new(status:, headers:, body: text.b) }
    self
  end

  # Raises +error+ (a network failure) for the next request.
  def fail_with(error)
    @mutex.synchronize { @queue << error }
    self
  end

  # Answers the next requests by calling the block with the Call.
  def on_call(&block)
    @mutex.synchronize { @queue << block }
    self
  end

  def last
    @calls.last
  end

  def operation_ids
    @calls.map(&:operation_id)
  end

  def call(verb:, url:, headers:, body:, timeout:)
    raise InvalidRequest, "a timeout must be a positive number, got #{timeout.inspect}" unless timeout.positive?

    call = check(verb, url, headers, body)
    queued = @mutex.synchronize do
      @calls << call
      @queue.shift
    end
    queued = queued.call(call) if queued.is_a?(Proc)
    raise queued if queued.is_a?(Exception)

    queued || example(MockAPI.operation(call.operation_id), call)
  end

  private

  def check(verb, url, headers, body)
    raise InvalidRequest, "#{url} isn't under #{BASE_URL}" unless url.start_with?("#{BASE_URL}/")

    uri = URI(url)
    path = uri.path.delete_prefix(BASE_PATH)
    operation, values = route(verb, path)
    raise InvalidRequest, "no operation for #{verb} #{path}" if operation.nil?

    headers = headers.to_h { |name, value| [name.downcase, value] }
    pairs = URI.decode_www_form(uri.query || "")
    problems = path_problems(operation, values) +
               query_problems(operation, pairs) +
               header_problems(operation, headers) +
               key_problems(operation, headers, pairs) +
               body_problems(operation, headers, body)
    raise InvalidRequest, "#{operation.id} (#{verb} #{path}): #{problems.join("; ")}" unless problems.empty?

    Call.new(verb:, path:, query: pairs.to_h, headers:, body:, operation_id: operation.id)
  end

  def route(verb, path)
    MockAPI.operations.each do |operation|
      next unless operation.verb == verb

      match = operation.pattern.match(path)
      return [operation, match.named_captures.transform_values { |value| URI.decode_uri_component(value) }] if match
    end
    nil
  end

  def parameters(operation, place)
    operation.parameters.select { |parameter| parameter["in"] == place }
  end

  def path_problems(operation, values)
    values.filter_map do |name, value|
      "empty path parameter #{name}" if value.empty?
    end + parameters(operation, "path").flat_map do |parameter|
      value_problems(parameter, values[parameter["name"]], "path parameter #{parameter["name"]}")
    end
  end

  def query_problems(operation, pairs)
    declared = parameters(operation, "query").to_h { |parameter| [parameter["name"], parameter] }
    names = pairs.map(&:first)
    problems = names.tally.select { |_name, count| count > 1 }.keys.map { |name| "query parameter #{name} sent twice" }
    problems += (names - declared.keys).map { |name| "unknown query parameter #{name}" }
    declared.each_value do |parameter|
      name = parameter["name"]
      value = pairs.find { |pair| pair.first == name }&.last
      problems << "query parameter #{name} is required" if value.nil? && parameter["required"]
      next if value.nil?

      problems.concat(value_problems(parameter, value, "query parameter #{name}"))
      problems.concat(style_problems(value)) if operation.id == "getQrImage" && name == "style"
    end
    problems
  end

  # A query, path or header value is text: it's valid when the text, or the number or boolean it
  # spells, matches the parameter's schema.
  def value_problems(parameter, value, label)
    schema = MockAPI.parameter_schemer(parameter.fetch("schema"))
    candidates = [value]
    candidates << Integer(value, 10) if value.match?(/\A-?\d+\z/)
    candidates << Float(value) if value.match?(/\A-?\d+(\.\d+)?\z/)
    candidates << (value == "true") if %w[true false].include?(value)
    return [] if candidates.any? { |candidate| schema.valid?(candidate) }

    ["#{label} #{value.inspect} doesn't match its schema"]
  end

  # GET /qr's style is a Style, as JSON
  def style_problems(value)
    style = JSON.parse(value)
    MockAPI.problems("#/components/schemas/Style", style).map { |problem| "style: #{problem}" }
  rescue JSON::ParserError => e
    ["style isn't JSON: #{e.message}"]
  end

  def header_problems(operation, headers)
    parameters(operation, "header").flat_map do |parameter|
      value = headers[parameter["name"].downcase]
      next(parameter["required"] ? ["header #{parameter["name"]} is required"] : []) if value.nil?

      value_problems(parameter, value, "header #{parameter["name"]}")
    end
  end

  # Which calls send the key: none on security: [] (except GET /qr with logoFileId, whose
  # description asks for it), maybe where {} is allowed, always elsewhere.
  def key_problems(operation, headers, pairs)
    authorization = headers["authorization"]
    security = operation.spec.fetch("security") { MockAPI.document["security"] } || []
    if operation.id == "getQrImage" && pairs.any? { |name, _| name == "logoFileId" }
      return authorization&.match?(/\ABearer \S+\z/) ? [] : ["GET /qr with logoFileId needs the key"]
    end
    return authorization.nil? ? [] : ["#{operation.id} must not send a key"] if security.empty?
    return [] if authorization&.match?(/\ABearer \S+\z/)
    return [] if authorization.nil? && security.include?({})

    ["#{operation.id} needs Authorization: Bearer <key>, got #{authorization.inspect}"]
  end

  def body_problems(operation, headers, body)
    request_body = operation.spec["requestBody"]
    if request_body.nil?
      return body.nil? ? [] : ["#{operation.id} takes no body"]
    end
    return request_body["required"] ? ["#{operation.id} needs a body"] : [] if body.nil?

    type = headers["content-type"]
    return ["the body's Content-Type is #{type.inspect}, not application/json"] unless type == "application/json"

    json = JSON.parse(body)
    pointer = "#{operation.pointer}/requestBody/content/application~1json/schema"
    MockAPI.problems(pointer, json).map { |problem| "body: #{problem}" }
  rescue JSON::ParserError => e
    ["the body isn't JSON: #{e.message}"]
  end

  # The document's own answer: its first success status, with the example that fits the request.
  def example(operation, call)
    status, response = operation.spec.fetch("responses").select { |code, _| code.start_with?("2") }.min_by(&:first)
    response = MockAPI.resolve(response)
    content = response["content"]
    return Qrdx::Response.new(status: status.to_i, headers: {}, body: "".b) if content.nil?

    type = content_type(operation, call, content)
    media = content.fetch(type)
    value = example_value(operation, call, media)
    text = type == "application/json" ? JSON.generate(value) : (value || "mock #{type} bytes")
    Qrdx::Response.new(status: status.to_i, headers: { "content-type" => type }, body: text.b)
  end

  def content_type(operation, call, content)
    case operation.id
    when "getQrImage" then QR_TYPES.fetch(call.query.fetch("format", "svg"))
    when "getBarcodeImage", "getSavedBarcodeImage" then BARCODE_TYPES.fetch(call.query.fetch("type", "svg"))
    when "createBarcodeImage" then BARCODE_TYPES.fetch(call.json.fetch("type", "svg"))
    when "createArt" then call.query["format"] == "png" ? "image/png" : "application/json"
    else content.key?("application/json") ? "application/json" : content.keys.first
    end
  end

  def example_value(operation, call, media)
    return media["example"] if media.key?("example")

    examples = media["examples"] || {}
    name = case operation.id
           when "createCodes"
             # Prefer: return=minimal answers with a CodeSummary example
             (call.json.is_a?(Array) ? "several" : "one") +
             (call.headers["prefer"].to_s.include?("return=minimal") ? "Minimal" : "")
           when "getHookSamples" then call.query["event"]
           when "deleteBarcode" then "trashed"
           end
    chosen = examples[name] || examples.values.first
    chosen && MockAPI.resolve(chosen)["value"]
  end
end

MockAPI.load!
