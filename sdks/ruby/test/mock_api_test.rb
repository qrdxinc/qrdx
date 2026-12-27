# frozen_string_literal: true

require_relative "test_helper"

# The mock is only as good as its checks: it refuses requests the document refuses, accepts the
# document's own request examples, and its answers are valid against the document's schemas.
class MockAPITest < Minitest::Test
  include QrdxTest

  AUTH = { "Authorization" => "Bearer #{QrdxTest::KEY}" }.freeze
  JSON_TYPE = { "Content-Type" => "application/json" }.freeze

  def send_request(verb, path, headers: {}, body: nil)
    mock.call(verb:, url: "#{MockAPI::BASE_URL}#{path}", headers:, body:, timeout: 1)
  end

  CREATE = JSON.generate("destinationUrl" => "https://example.com")
  BAD_STYLE = URI.encode_www_form_component('{"bodyPattern":"blob"}')

  # [why it's refused, verb, path, headers, body]
  REFUSALS = [
    ["unknown query parameter page", "GET", "/codes?page=2", AUTH],
    ['query parameter limit "500"', "GET", "/codes?limit=500", AUTH],
    ['query parameter status "deleted"', "GET", "/codes?status=deleted", AUTH],
    ["sent twice", "GET", "/codes?q=a&q=b", AUTH],
    ["query parameter data is required", "GET", "/qr"],
    ["query parameter event is required", "GET", "/hooks/sample", AUTH],
    ["needs Authorization", "GET", "/codes"],
    ["needs Authorization", "GET", "/codes", { "Authorization" => "Token x" }],
    ["must not send a key", "GET", "/community/items", AUTH],
    ["must not send a key", "GET", "/qr?data=x", AUTH],
    ["GET /qr with logoFileId needs the key", "GET", "/qr?data=x&logoFileId=abcdefghij0123456789"],
    ["style: ", "GET", "/qr?data=x&style=#{BAD_STYLE}"],
    ["style isn't JSON", "GET", "/qr?data=x&style=%7Bnope"],
    ["header Idempotency-Key", "POST", "/codes", AUTH.merge(JSON_TYPE, "Idempotency-Key" => "has spaces"), CREATE],
    ["header Prefer", "POST", "/codes", AUTH.merge(JSON_TYPE, "Prefer" => "return=everything"), CREATE],
    ["body: ", "POST", "/codes", AUTH.merge(JSON_TYPE), JSON.generate("title" => "No URL")],
    ["body: ", "PATCH", "/codes/cm1", AUTH.merge(JSON_TYPE), JSON.generate("archived" => "yes")],
    ["body: ", "POST", "/hooks", AUTH.merge(JSON_TYPE), JSON.generate("events" => [])],
    ["body: ", "POST", "/conversions", JSON_TYPE, JSON.generate("name" => "a<b")],
    ["needs a body", "POST", "/codes", AUTH],
    ["takes no body", "DELETE", "/codes/cm1", AUTH.merge(JSON_TYPE), "{}"],
    ["not application/json", "POST", "/hooks", AUTH, "{}"],
    ["isn't JSON", "POST", "/hooks", AUTH.merge(JSON_TYPE), "{"],
    ["path parameter id", "GET", "/community/items/not-an-id"],
    ["no operation for PUT /codes", "PUT", "/codes"],
    ["no operation for GET /nope", "GET", "/nope"]
  ].freeze

  def test_it_refuses_what_the_document_refuses
    REFUSALS.each do |reason, verb, path, headers, body|
      error = assert_raises(MockAPI::InvalidRequest, reason) { send_request(verb, path, headers: headers || {}, body:) }

      assert_includes error.message, reason
    end
    assert_empty mock.calls
  end

  def test_it_refuses_another_host
    assert_raises(MockAPI::InvalidRequest) do
      mock.call(verb: "GET", url: "https://api.qrdx.dev/v1/me", headers: AUTH, body: nil, timeout: 1)
    end
  end

  def test_it_accepts_every_request_example_in_the_document
    count = 0
    MockAPI.operations.each do |operation|
      media = operation.spec.dig("requestBody", "content", "application/json") or next
      examples = if media.key?("example")
                   [media["example"]]
                 else
                   media.fetch("examples", {}).values.map do |e|
                     MockAPI.resolve(e)["value"]
                   end
                 end
      examples.each do |example|
        path = operation.template.gsub(/\{(\w+)\}/) do
          parameter = operation.parameters.find { |item| item["in"] == "path" && item["name"] == Regexp.last_match(1) }
          parameter&.[]("example") || "x1"
        end
        headers = operation.spec["security"] == [] ? JSON_TYPE : AUTH.merge(JSON_TYPE)
        send_request(operation.verb, path, headers:, body: JSON.generate(example))
        count += 1
      end
    end

    assert_operator count, :>=, 15
  end

  def test_every_json_response_example_matches_its_schema
    count = 0
    MockAPI.operations.each do |operation|
      operation.spec.fetch("responses").each do |status, response|
        pointer = response.key?("$ref") ? response["$ref"] : "#{operation.pointer}/responses/#{status}"
        media = MockAPI.resolve(response).dig("content", "application/json") or next
        examples = if media.key?("example")
                     { "example" => media["example"] }
                   else
                     media.fetch("examples",
                                 {}).transform_values do |e|
                       MockAPI.resolve(e)["value"]
                     end
                   end
        examples.each do |name, value|
          problems = MockAPI.problems("#{pointer}/content/application~1json/schema", value)

          assert_empty problems, "#{operation.id} #{status} #{name}"
          count += 1
        end
      end
    end

    assert_operator count, :>=, 150
  end

  def test_its_answers_for_images
    image = send_request("GET", "/qr?data=x&format=webp")

    assert_equal "image/webp", image.headers["content-type"]
    assert send_request("GET", "/qr?data=x").body.start_with?("<svg")
  end
end
