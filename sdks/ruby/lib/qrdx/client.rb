# frozen_string_literal: true

require "json"
require "time"
require "uri"

module Qrdx
  # The QRdx REST API (https://qrdx.dev/docs/developers/rest-api).
  #
  #   client = Qrdx::Client.new                       # the key from QRDX_API_KEY
  #   code = client.codes.create(destination_url: "https://example.com/menu", title: "Menu")
  #   code.short_link                                  # what the QR code encodes
  #
  # +api_key+ is an API key (+qrdx_…+) or an OAuth access token; it defaults to +QRDX_API_KEY+.
  # +base_url+ points at a self-hosted deployment (+QRDX_BASE_URL+, else https://api.qrdx.dev/v1).
  # 429 answers, and 5xx answers to requests that are safe to repeat, are retried +max_retries+
  # times, honouring +Retry-After+ up to +max_retry_wait+ seconds; a longer +Retry-After+ raises
  # the RateLimitError at once. +timeout+ is in seconds, per attempt.
  #
  # A client holds no state that changes between requests, so threads can share one.
  class Client
    DEFAULT_BASE_URL = "https://api.qrdx.dev/v1"
    DEFAULT_TIMEOUT = 60
    DEFAULT_MAX_RETRIES = 2
    # A Retry-After longer than this isn't waited out (the daily quota resets at 00:00 UTC):
    # the RateLimitError is raised with its retry_after instead.
    DEFAULT_MAX_RETRY_WAIT = 60
    RETRY_STATUSES = [500, 502, 503, 504].freeze

    attr_reader :base_url, :timeout, :max_retries, :max_retry_wait,
                :codes, :aliases, :conversions, :hooks, :themes, :barcodes, :community, :art

    # +headers+ are added to every request. +adapter+ sends the requests (see NetHTTPAdapter);
    # +sleep+ waits between retries (a callable taking seconds). Tests pass their own.
    def initialize(
      api_key: nil, base_url: nil, max_retries: DEFAULT_MAX_RETRIES, max_retry_wait: DEFAULT_MAX_RETRY_WAIT,
      timeout: DEFAULT_TIMEOUT, headers: {}, adapter: NetHTTPAdapter.new, sleep: Kernel.method(:sleep)
    )
      raise ArgumentError, "max_retries must be an Integer, 0 or more" unless max_retries.is_a?(Integer) && max_retries >= 0
      raise ArgumentError, "max_retry_wait must be 0 or more" unless max_retry_wait.is_a?(Numeric) && max_retry_wait >= 0
      raise ArgumentError, "timeout must be more than 0" unless timeout.is_a?(Numeric) && timeout.positive?

      @api_key = present(api_key.nil? ? ENV.fetch("QRDX_API_KEY", nil) : api_key)
      @base_url = (present(base_url) || present(ENV.fetch("QRDX_BASE_URL", nil)) || DEFAULT_BASE_URL).sub(%r{/+\z}, "").freeze
      @max_retries = max_retries
      @max_retry_wait = max_retry_wait
      @timeout = timeout
      @headers = { "User-Agent" => "qrdx-ruby/#{VERSION} ruby/#{RUBY_VERSION}" }.merge(headers.transform_keys(&:to_s)).freeze
      @adapter = adapter
      @sleep = sleep
      @codes = Codes.new(self)
      @aliases = Aliases.new(self)
      @conversions = Conversions.new(self)
      @hooks = Hooks.new(self)
      @themes = Themes.new(self)
      @barcodes = Barcodes.new(self)
      @community = Community.new(self)
      @art = Art.new(self)
      freeze
    end

    # Whether the client has an API key or token.
    def api_key?
      !@api_key.nil?
    end

    # A QR code drawn by the API (+GET /qr+): every style, every format. No key is needed,
    # except for +logo_file_id+ (a logo your workspace uploaded).
    #
    # The design goes in +style+ as JSON: a Hash in the API's camelCase shape, snake_case keyword
    # arguments, or both (the keywords win). Fields the design leaves out take the engine's
    # defaults (circle dots, gear eyes, circle centres, margin 0, level Q), as the editor and the
    # other QRdx libraries draw them; pass +engine_defaults: false+ to leave them to the API's own
    # (square shapes, margin 4). With +item+ (a community frame or theme), no defaults are sent:
    # +style+ wins over the item, so only the fields you give change its design.
    #
    #   image = client.render("https://qrdx.dev", format: "png", size: 1024, body_pattern: "rounded")
    #   image.save("qr.png")
    def render(
      data, style = nil, format: "svg", size: nil, item: nil, frame: nil, frame_text: nil, logo_icon: nil,
      logo_file_id: nil, engine_defaults: true, **style_props
    )
      raise ArgumentError, "render needs the text or URL to encode" if data.nil? || data.to_s.empty?

      design = Style.camelize(style || {}).merge(Style.camelize(style_props))
      Style::LOCAL_ONLY.each do |key, reason|
        raise ArgumentError, "render can't send #{key}: #{reason}" if design.key?(key)
      end
      # GET /qr layers style over an item, so defaults would replace the item's own shapes
      design = Style::ENGINE_DEFAULTS.merge(design) if engine_defaults && item.nil?
      query = {
        data: data.to_s, format:, size:, style: design.empty? ? nil : JSON.generate(design), item:, frame:,
        frameText: frame_text, logoIcon: logo_icon, logoFileId: logo_file_id
      }
      # A logo you uploaded needs the workspace's key; other renders send none, because
      # GET /qr limits keyless calls by IP and a key would only expose it
      perform(Request.build("GET", "/qr", Parse.image, query:, auth: logo_file_id ? :required : :none))
    end

    # The user the key or token acts for (+GET /me+).
    def me
      perform(Request.build("GET", "/me", Parse.data(Profile)))
    end

    def inspect
      "#<#{self.class.name} base_url=#{base_url.inspect} api_key=#{api_key? ? "[set]" : "none"}>"
    end
    alias_method :to_s, :inspect

    # Sends a request, retrying as the class comment says, and reads its answer.
    # @api private
    def perform(request)
      url = url_for(request)
      headers = headers_for(request)
      body = request.body.nil? ? nil : JSON.generate(request.body)
      headers["Content-Type"] = "application/json" unless body.nil?
      headers.freeze
      timeout = request.timeout ? [request.timeout, @timeout].max : @timeout
      attempt = 0
      loop do
        begin
          response = normalize(@adapter.call(verb: request.verb, url:, headers:, body:, timeout:))
        rescue ConnectionError, *NetHTTPAdapter::NETWORK_ERRORS => e
          delay = retry_delay(request, attempt, nil)
          raise ConnectionError, "#{request.verb} #{url}: #{e.message}" if delay.nil?
        else
          return finish(request, response) if response.status < 400

          delay = retry_delay(request, attempt, response)
          return finish(request, response) if delay.nil?
        end
        @sleep.call(delay)
        attempt += 1
      end
    end

    # +Retry-After+ in seconds, from a number or an HTTP date; nil when absent or unreadable.
    def self.parse_retry_after(value, now: Time.now)
      return nil if value.nil? || value.strip.empty?
      return [value.to_f, 0.0].max if value.match?(/\A\s*-?\d+(?:\.\d+)?\s*\z/)

      [Time.httpdate(value.strip) - now, 0.0].max
    rescue ArgumentError
      nil
    end

    private

    def present(value)
      value.nil? || value.to_s.empty? ? nil : value.to_s.dup.freeze
    end

    def url_for(request)
      query = request.query.map { |key, value| [key.to_s, value.to_s] }
      query.empty? ? base_url + request.path : "#{base_url}#{request.path}?#{URI.encode_www_form(query)}"
    end

    def headers_for(request)
      headers = @headers.merge(request.headers)
      return headers if request.auth == :none

      if @api_key
        headers["Authorization"] = "Bearer #{@api_key}"
      elsif request.auth == :required
        raise MissingAPIKeyError, "This call needs an API key: pass api_key: to Qrdx::Client.new or set QRDX_API_KEY."
      end
      headers
    end

    # The adapter's answer with lowercase header names and a binary body.
    def normalize(response)
      Response.new(
        status: Integer(response.status),
        headers: response.headers.to_h { |name, value| [name.to_s.downcase, value.to_s] }.freeze,
        body: response.body.to_s.b.freeze
      )
    end

    # Seconds to wait before retrying, or nil to stop.
    def retry_delay(request, attempt, response)
      return nil if attempt >= max_retries

      backoff = [2**attempt, 8].min * (1 + (rand * 0.25))
      return request.retry_safe ? backoff : nil if response.nil?

      after = Client.parse_retry_after(response.headers["retry-after"])
      if response.status == 429
        return backoff if after.nil?

        return after <= max_retry_wait ? after : nil
      end
      return nil unless RETRY_STATUSES.include?(response.status) && request.retry_safe

      after.nil? ? backoff : [after, max_retry_wait].min
    end

    def finish(request, response)
      raise error_for(response) if response.status >= 400

      request.parse.call(response)
    end

    def error_for(response)
      parsed = begin
        JSON.parse(response.body.dup.force_encoding(Encoding::UTF_8))
      rescue JSON::ParserError, EncodingError
        nil
      end
      body = parsed.is_a?(Hash) ? parsed : {}
      code = (body["code"] || body["error"] || "UNKNOWN").to_s
      message = (body["message"] || body["error_description"] || "HTTP #{response.status}").to_s
      kind = ERRORS_BY_STATUS.fetch(response.status) { response.status >= 500 ? InternalServerError : APIError }
      kind.new(
        response.status, code, message,
        body:, headers: response.headers,
        retry_after: Client.parse_retry_after(response.headers["retry-after"])
      )
    end
  end
end
