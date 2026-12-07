# frozen_string_literal: true

require_relative "test_helper"

# Which calls send the key: none on GET /qr (unless logo_file_id), GET and POST /barcode and the
# community; when present on conversions; always elsewhere, failing before any request without one.
class KeysTest < Minitest::Test
  include QrdxTest

  KEYLESS = %w[getQrImage getBarcodeImage createBarcodeImage listCommunityItems getCommunityItem].freeze
  OPTIONAL = %w[createConversion].freeze

  def test_keyless_calls_never_send_the_key
    KEYLESS.each do |id|
      CALLS.fetch(id).last.call(client)

      assert_nil mock.last.headers["authorization"], id
    end
  end

  def test_the_other_calls_send_the_key
    (CALLS.keys - KEYLESS).each do |id|
      CALLS.fetch(id).last.call(client)

      assert_equal "Bearer #{KEY}", mock.last.headers["authorization"], id
    end
  end

  def test_calls_that_need_a_key_fail_before_sending_without_one
    api = client(api_key: nil)
    (CALLS.keys - KEYLESS - OPTIONAL).each do |id|
      error = assert_raises(Qrdx::MissingAPIKeyError, id) { CALLS.fetch(id).last.call(api) }

      assert_includes error.message, "QRDX_API_KEY"
    end
    assert_empty mock.calls
  end

  def test_keyless_and_optional_calls_work_without_a_key
    api = client(api_key: nil)
    (KEYLESS + OPTIONAL).each { |id| CALLS.fetch(id).last.call(api) }

    assert_equal KEYLESS + OPTIONAL, mock.operation_ids
    assert(mock.calls.all? { |call| call.headers["authorization"].nil? })
  end

  def test_a_logo_file_id_sends_the_key
    client.render("https://qrdx.dev", logo_file_id: "abcdefghij0123456789")

    assert_equal "Bearer #{KEY}", mock.last.headers["authorization"]
    assert_raises(Qrdx::MissingAPIKeyError) do
      client(api_key: nil).render("https://qrdx.dev", logo_file_id: "abcdefghij0123456789")
    end
  end

  def test_the_key_comes_from_the_environment
    with_env("QRDX_API_KEY" => "qrdx_#{"1" * 40}") do
      Qrdx::Client.new(base_url: MockAPI::BASE_URL, adapter: mock).me

      assert_equal "Bearer qrdx_#{"1" * 40}", mock.last.headers["authorization"]
      assert_predicate Qrdx::Client.new, :api_key?
    end
  end

  def test_an_explicit_key_wins_over_the_environment
    with_env("QRDX_API_KEY" => "qrdx_#{"1" * 40}") do
      client.me

      assert_equal "Bearer #{KEY}", mock.last.headers["authorization"]
    end
  end

  def test_an_empty_key_is_no_key
    with_env("QRDX_API_KEY" => "") do
      refute_predicate Qrdx::Client.new, :api_key?
      refute_predicate Qrdx::Client.new(api_key: ""), :api_key?
    end
  end

  def test_the_base_url
    assert_equal "https://api.qrdx.dev/v1", Qrdx::Client.new.base_url
    assert_equal "https://qr.example.com/api/v1", Qrdx::Client.new(base_url: "https://qr.example.com/api/v1//").base_url
    with_env("QRDX_BASE_URL" => "https://self-hosted.example/v1") do
      assert_equal "https://self-hosted.example/v1", Qrdx::Client.new.base_url
      assert_equal "https://other.example/v1", Qrdx::Client.new(base_url: "https://other.example/v1").base_url
    end
  end

  def test_the_user_agent_and_extra_headers
    client(headers: { "X-Trace" => "abc", accept_language: "en" }).me
    headers = mock.last.headers

    assert_equal "qrdx-ruby/#{Qrdx::VERSION} ruby/#{RUBY_VERSION}", headers["user-agent"]
    assert_equal "abc", headers["x-trace"]
    assert_equal "en", headers["accept_language"]
  end

  def test_inspect_never_shows_the_key
    api = client

    refute_includes api.inspect, KEY
    refute_includes api.to_s, KEY
    assert_includes api.inspect, "api_key=[set]"
    assert_includes client(api_key: nil).inspect, "api_key=none"
  end

  def test_a_client_is_frozen_and_shared_between_threads
    api = client

    assert_predicate api, :frozen?
    assert_predicate api.codes, :frozen?
    threads = 8.times.map do |index|
      Thread.new { 5.times.map { api.codes.get("cm#{index}").id } }
    end
    threads.each(&:join)

    assert_equal 40, mock.calls.size
    assert_equal 8, mock.calls.map(&:path).uniq.size
  end
end
