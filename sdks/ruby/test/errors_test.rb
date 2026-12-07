# frozen_string_literal: true

require_relative "test_helper"

# Errors: one class per status, carrying the API's code, message, body, headers and retry_after.
class ErrorsTest < Minitest::Test
  include QrdxTest

  CLASSES = {
    400 => Qrdx::BadRequestError, 401 => Qrdx::AuthenticationError, 402 => Qrdx::PaymentRequiredError,
    403 => Qrdx::PermissionDeniedError, 404 => Qrdx::NotFoundError, 409 => Qrdx::ConflictError,
    413 => Qrdx::PayloadTooLargeError, 415 => Qrdx::UnsupportedMediaTypeError,
    422 => Qrdx::UnprocessableEntityError, 429 => Qrdx::RateLimitError
  }.freeze

  def test_every_documented_error_example_raises_its_class
    examples = QrdxTest.error_examples

    assert_operator examples.size, :>, 100
    examples.each do |id, status, name, body|
      api = client(max_retries: 0)
      mock.answer(status, json: body, headers: { "X-Request-Id" => "req_#{id}" })
      error = assert_raises(Qrdx::APIError, "#{id} #{status} #{name}") { CALLS.fetch(id).last.call(api) }
      expected = CLASSES.fetch(status) { Qrdx::InternalServerError }

      assert_instance_of expected, error, "#{id} #{status} #{name}"
      assert_equal status, error.status
      assert_equal body.fetch("code"), error.code
      assert_equal body.fetch("message"), error.message
      assert_equal body, error.body
      assert_equal "req_#{id}", error.headers["x-request-id"]
    end
  end

  def test_every_class_is_an_api_error_and_a_qrdx_error
    (CLASSES.values + [Qrdx::InternalServerError]).each do |kind|
      assert_operator kind, :<, Qrdx::APIError
      assert_operator kind, :<, Qrdx::Error
    end
    [Qrdx::MissingAPIKeyError, Qrdx::ConnectionError, Qrdx::DecodeError, Qrdx::InvalidSignatureError].each do |kind|
      assert_operator kind, :<, Qrdx::Error
    end
    assert_operator Qrdx::Error, :<, StandardError
  end

  def test_ruby_prints_the_status_and_the_code
    mock.answer(404, json: { "code" => "NOT_FOUND", "message" => "No code with that id", "status" => 404 })
    error = assert_raises(Qrdx::NotFoundError) { client.codes.get("cm1") }

    assert_equal "No code with that id", error.message
    assert_includes error.full_message(highlight: false), "404 NOT_FOUND: No code with that id (Qrdx::NotFoundError)"
  end

  def test_a_rate_limit_error_carries_retry_after
    mock.answer(429, json: { "code" => "RATE_LIMITED", "message" => "Slow down", "status" => 429 },
                     headers: { "Retry-After" => "7200", "X-RateLimit-Remaining" => "0" })
    error = assert_raises(Qrdx::RateLimitError) { client.codes.list }

    assert_in_delta 7200.0, error.retry_after
    assert_equal "0", error.headers["x-ratelimit-remaining"]
  end

  def test_an_oauth_shaped_error
    body = { "error" => "invalid_token", "error_description" => "The access token expired" }
    mock.answer(401, json: body)
    error = assert_raises(Qrdx::AuthenticationError) { client.me }

    assert_equal "invalid_token", error.code
    assert_equal "The access token expired", error.message
  end

  def test_a_body_that_isnt_json
    mock.answer(502, body: "<html>Bad gateway</html>", headers: { "content-type" => "text/html" })
    error = assert_raises(Qrdx::InternalServerError) { client(max_retries: 0).codes.get("cm1") }

    assert_equal 502, error.status
    assert_equal "UNKNOWN", error.code
    assert_equal "HTTP 502", error.message
    assert_empty(error.body)
  end

  def test_an_undocumented_status
    mock.answer(418, json: { "code" => "TEAPOT", "message" => "No coffee", "status" => 418 })
    error = assert_raises(Qrdx::APIError) { client.codes.get("cm1") }

    assert_instance_of Qrdx::APIError, error
    assert_equal "TEAPOT", error.code
  end

  def test_a_success_that_isnt_the_json_expected
    mock.answer(200, body: "not json", headers: { "content-type" => "application/json" })
    assert_raises(Qrdx::DecodeError) { client.codes.get("cm1") }

    mock.answer(200, json: { "nothing" => true })
    assert_raises(Qrdx::DecodeError) { client.codes.get("cm1") }

    mock.answer(200, json: { "data" => "a string" })
    assert_raises(Qrdx::DecodeError) { client.codes.get("cm1") }

    mock.answer(200, json: { "data" => [] })
    assert_raises(Qrdx::DecodeError) { client.codes.list }

    mock.answer(200, json: { "data" => {} })
    assert_raises(Qrdx::DecodeError) { client.hooks.list }
  end

  def test_mistakes_are_caught_before_sending
    api = client

    [
      -> { api.codes.get("") },
      -> { api.codes.get(nil) },
      -> { api.codes.update("cm1") },
      -> { api.codes.create_many([]) },
      -> { api.codes.create_many(["https://example.com"]) },
      -> { api.barcodes.update("bc_1") },
      -> { api.barcodes.render(format: "ean13", data: "1", method: :put) },
      -> { api.hooks.create(target_url: "https://example.com/h", events: []) },
      -> { api.art.create(prompt: "no text or code") },
      -> { api.art.create_png },
      -> { api.render("") },
      -> { api.render("x", imageSettings: { src: "logo.png" }) },
      -> { api.render("x", exact_level: true) },
      -> { api.render("x", "not a hash") },
      -> { api.aliases.delete("cm1", "") }
    ].each_with_index do |call, index|
      assert_raises(ArgumentError, "call #{index}") { call.call }
    end
    assert_empty mock.calls
  end

  def test_unknown_keywords_are_refused_by_ruby
    assert_raises(ArgumentError) { client.codes.create(destination_url: "https://example.com", colour: "red") }
    assert_raises(ArgumentError) { client.codes.list(page: 2) }
    assert_empty mock.calls
  end
end
