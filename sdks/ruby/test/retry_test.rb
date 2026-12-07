# frozen_string_literal: true

require_relative "test_helper"

# Retries: always on 429, on 5xx and dropped connections only where repeating is safe, with
# Retry-After honoured up to max_retry_wait. Waits go through the injected sleep.
class RetryTest < Minitest::Test
  include QrdxTest

  RATE_LIMITED = { "code" => "RATE_LIMITED", "message" => "Too many requests", "status" => 429 }.freeze
  INTERNAL = { "code" => "INTERNAL_ERROR", "message" => "Something went wrong", "status" => 500 }.freeze

  def test_a_429_is_retried_after_retry_after
    mock.answer(429, json: RATE_LIMITED, headers: { "Retry-After" => "3" })
    code = client.codes.get("cm1")

    assert_kind_of Qrdx::Code, code
    assert_equal [3.0], sleeps.seconds
    assert_equal 2, mock.calls.size
  end

  def test_a_429_without_retry_after_backs_off
    mock.answer(429, json: RATE_LIMITED).answer(429, json: RATE_LIMITED)
    client.codes.get("cm1")

    assert_equal 3, mock.calls.size
    assert_in_delta 1.125, sleeps.seconds[0], 0.125
    assert_in_delta 2.25, sleeps.seconds[1], 0.25
  end

  def test_an_http_date_retry_after
    mock.answer(429, json: RATE_LIMITED, headers: { "Retry-After" => (Time.now + 30).httpdate })
    client.codes.get("cm1")

    assert_in_delta 30, sleeps.seconds.first, 1.5
  end

  def test_a_retry_after_past_the_cap_raises_at_once
    mock.answer(429, json: RATE_LIMITED, headers: { "Retry-After" => "3600" })
    error = assert_raises(Qrdx::RateLimitError) { client.codes.get("cm1") }

    assert_in_delta 3600.0, error.retry_after
    assert_equal "RATE_LIMITED", error.code
    assert_empty sleeps.seconds
    assert_equal 1, mock.calls.size
  end

  def test_the_cap_can_be_raised
    mock.answer(429, json: RATE_LIMITED, headers: { "Retry-After" => "120" })
    client(max_retry_wait: 300).codes.get("cm1")

    assert_equal [120.0], sleeps.seconds
  end

  def test_retries_stop_after_max_retries
    3.times { mock.answer(429, json: RATE_LIMITED, headers: { "Retry-After" => "1" }) }
    error = assert_raises(Qrdx::RateLimitError) { client.codes.list }

    assert_equal 429, error.status
    assert_equal 3, mock.calls.size
    assert_equal [1.0, 1.0], sleeps.seconds
  end

  def test_max_retries_zero_never_retries
    mock.answer(503, json: INTERNAL)
    assert_raises(Qrdx::InternalServerError) { client(max_retries: 0).codes.get("cm1") }

    assert_equal 1, mock.calls.size
    assert_empty sleeps.seconds
  end

  def test_backoff_doubles_up_to_eight_seconds
    6.times { mock.answer(502, json: INTERNAL) }
    client(max_retries: 6).codes.get("cm1")

    [1, 2, 4, 8, 8, 8].each_with_index do |base, index|
      assert_operator sleeps.seconds[index], :>=, base
      assert_operator sleeps.seconds[index], :<=, base * 1.25
    end
  end

  def test_a_5xx_on_a_safe_call_is_retried
    %w[GET PATCH DELETE].zip([
                               ->(c) { c.codes.get("cm1") },
                               ->(c) { c.codes.update("cm1", title: "x") },
                               ->(c) { c.codes.delete("cm1") }
                             ]).each do |verb, call|
      mock.answer(500, json: INTERNAL)
      call.call(client)

      assert_equal [verb, verb], mock.calls.last(2).map(&:verb)
    end
  end

  def test_a_5xx_retry_after_is_capped_by_the_wait
    mock.answer(503, json: INTERNAL, headers: { "Retry-After" => "500" })
    client.codes.get("cm1")

    assert_equal [60], sleeps.seconds
  end

  def test_a_5xx_on_an_unsafe_post_is_not_retried
    [
      ->(c) { c.hooks.create(target_url: "https://example.com/h", events: ["scan.created"]) },
      ->(c) { c.barcodes.create(format: "ean13", value: "4006381333931") },
      ->(c) { c.conversions.create(sid: "s_1", name: "purchase") }
    ].each do |call|
      mock.answer(500, json: INTERNAL)
      before = mock.calls.size
      assert_raises(Qrdx::InternalServerError) { call.call(client) }

      assert_equal before + 1, mock.calls.size
    end
    assert_empty sleeps.seconds
  end

  def test_a_429_on_an_unsafe_post_is_retried
    mock.answer(429, json: RATE_LIMITED, headers: { "Retry-After" => "2" })
    client.hooks.create(target_url: "https://example.com/h", events: ["scan.created"])

    assert_equal 2, mock.calls.size
  end

  def test_safe_posts_are_retried_on_a_5xx
    [
      ->(c) { c.codes.create(destination_url: "https://example.com") },
      ->(c) { c.codes.create_many([{ destination_url: "https://example.com" }]) },
      ->(c) { c.aliases.add("cm1", path: "/r/a") },
      ->(c) { c.conversions.create(sid: "s_1", id: "order-1") },
      ->(c) { c.barcodes.render(format: "ean13", data: "4006381333931", method: :post) },
      ->(c) { c.art.create(text: "https://qrdx.dev") }
    ].each do |call|
      mock.answer(503, json: INTERNAL)
      before = mock.calls.size
      call.call(client)

      assert_equal before + 2, mock.calls.size
    end
  end

  def test_create_sends_the_same_idempotency_key_on_each_try
    mock.answer(500, json: INTERNAL)
    client.codes.create(destination_url: "https://example.com/menu")
    keys = mock.calls.map { |call| call.headers["idempotency-key"] }

    assert_equal 2, keys.size
    assert_equal 1, keys.uniq.size
    assert_match(/\A\h{8}-\h{4}-4\h{3}-[89ab]\h{3}-\h{12}\z/, keys.first)
    assert_equal mock.calls.first.body, mock.calls.last.body
  end

  def test_each_create_gets_its_own_key_unless_given_one
    api = client
    api.codes.create(destination_url: "https://example.com/a")
    api.codes.create(destination_url: "https://example.com/b")
    api.codes.create(destination_url: "https://example.com/c", idempotency_key: "batch-2026-12-07")
    keys = mock.calls.map { |call| call.headers["idempotency-key"] }

    assert_equal 3, keys.uniq.size
    assert_equal "batch-2026-12-07", keys.last
  end

  def test_a_dropped_connection_is_retried_when_safe
    mock.fail_with(Errno::ECONNRESET.new("by peer"))
    client.codes.get("cm1")

    assert_equal 2, mock.calls.size
    assert_equal 1, sleeps.seconds.size
  end

  def test_timeouts_are_retried_then_raised_as_connection_errors
    3.times { mock.fail_with(Net::ReadTimeout.new) }
    error = assert_raises(Qrdx::ConnectionError) { client.codes.get("cm1") }

    assert_kind_of Net::ReadTimeout, error.cause
    assert_includes error.message, "GET #{MockAPI::BASE_URL}/codes/cm1"
    assert_equal 3, mock.calls.size
  end

  def test_a_dropped_connection_on_an_unsafe_post_is_not_retried
    mock.fail_with(EOFError.new("end of file reached"))
    assert_raises(Qrdx::ConnectionError) do
      client.hooks.create(target_url: "https://example.com/h", events: ["scan.created"])
    end

    assert_equal 1, mock.calls.size
  end

  def test_an_adapters_own_connection_error_is_retried
    mock.fail_with(Qrdx::ConnectionError.new("socket closed"))
    client.themes.list

    assert_equal 2, mock.calls.size
  end

  def test_other_errors_from_the_adapter_are_not_caught
    mock.fail_with(TypeError.new("a bug"))

    assert_raises(TypeError) { client.codes.get("cm1") }
    assert_equal 1, mock.calls.size
  end

  def test_a_4xx_is_never_retried
    mock.answer(404, json: { "code" => "NOT_FOUND", "message" => "Not found", "status" => 404 })
    assert_raises(Qrdx::NotFoundError) { client.codes.get("cm1") }

    assert_equal 1, mock.calls.size
  end

  def test_art_gets_ninety_seconds_and_other_calls_the_client_timeout
    timeouts = []
    adapter = lambda do |verb:, url:, headers:, body:, timeout:|
      timeouts << timeout
      mock.call(verb:, url:, headers:, body:, timeout:)
    end
    api = Qrdx::Client.new(api_key: KEY, base_url: MockAPI::BASE_URL, adapter:, timeout: 20)
    api.art.create(text: "https://qrdx.dev")
    api.codes.get("cm1")
    Qrdx::Client.new(api_key: KEY, base_url: MockAPI::BASE_URL, adapter:, timeout: 120).art.create(text: "x")

    assert_equal [90, 20, 120], timeouts
  end

  def test_parse_retry_after
    now = Time.utc(2026, 12, 7, 12, 0, 0)

    assert_in_delta 5.0, Qrdx::Retries.parse_retry_after("5", now:)
    assert_in_delta 1.5, Qrdx::Retries.parse_retry_after(" 1.5 ", now:)
    assert_in_delta 0.0, Qrdx::Retries.parse_retry_after("-3", now:)
    assert_in_delta 90.0, Qrdx::Retries.parse_retry_after("Mon, 07 Dec 2026 12:01:30 GMT", now:)
    assert_in_delta 0.0, Qrdx::Retries.parse_retry_after("Mon, 07 Dec 2026 11:00:00 GMT", now:)
    assert_nil Qrdx::Retries.parse_retry_after("soon", now:)
    assert_nil Qrdx::Retries.parse_retry_after("", now:)
    assert_nil Qrdx::Retries.parse_retry_after(nil, now:)
  end

  def test_max_retries_must_be_zero_or_more
    assert_raises(ArgumentError) { client(max_retries: -1) }
    assert_raises(ArgumentError) { client(max_retries: 1.5) }
    assert_raises(ArgumentError) { client(max_retry_wait: -1) }
    assert_raises(ArgumentError) { client(timeout: 0) }
  end
end
