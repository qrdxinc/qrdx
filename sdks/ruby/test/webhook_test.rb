# frozen_string_literal: true

require_relative "test_helper"

# Qrdx::Webhook answers as the server's own verifySignature does: the cases in
# fixtures/webhook-cases.json were run through it (fixtures/webhook-cases.ts).
class WebhookTest < Minitest::Test
  FIXTURE = JSON.parse(File.read(File.expand_path("fixtures/webhook-cases.json", __dir__))).freeze
  SECRET = FIXTURE.fetch("secret")
  BODY = FIXTURE.fetch("body")
  NOW = FIXTURE.fetch("now")
  T = FIXTURE.fetch("timestamp")

  def header_of(item)
    repeat = item["repeat"]
    repeat ? (repeat.fetch("text") * repeat.fetch("times")) + item.fetch("header") : item.fetch("header")
  end

  FIXTURE.fetch("cases").each do |item|
    define_method(:"test_server_case: #{item.fetch("name")}") do
      started = Process.clock_gettime(Process::CLOCK_MONOTONIC)
      valid = Qrdx::Webhook.valid?(
        item.fetch("body", BODY), header_of(item), item.fetch("secret", SECRET),
        tolerance: item.fetch("tolerance", 300), now: item.fetch("now", NOW)
      )

      assert_equal item.fetch("valid"), valid
      assert_operator Process.clock_gettime(Process::CLOCK_MONOTONIC) - started, :<, 2
    end
  end

  def test_the_fixture_has_the_cases
    assert_operator FIXTURE.fetch("cases").size, :>=, 50
    assert_includes FIXTURE.fetch("cases").map { |item| item["valid"] }, true
    assert_includes FIXTURE.fetch("cases").map { |item| item["valid"] }, false
  end

  def test_node_crypto_vectors
    FIXTURE.fetch("vectors").each do |vector|
      assert_equal vector.fetch("header"), Qrdx::Webhook.sign(vector.fetch("body"), SECRET, timestamp: T)
      assert_equal vector.fetch("v1"), Qrdx::Webhook.signature(vector.fetch("body"), SECRET, T)
      assert Qrdx::Webhook.verify!(vector.fetch("body"), vector.fetch("header"), SECRET, now: NOW)
    end
  end

  def test_the_body_as_bytes_or_text_signs_the_same
    body = FIXTURE.fetch("vectors")[1].fetch("body")
    header = Qrdx::Webhook.sign(body, SECRET, timestamp: T)

    assert Qrdx::Webhook.valid?(body.b, header, SECRET, now: NOW)
    assert Qrdx::Webhook.valid?(body.encode(Encoding::UTF_8), header, SECRET, now: NOW)
  end

  def test_each_reason
    header = Qrdx::Webhook.sign(BODY, SECRET, timestamp: T)
    {
      [BODY, header, ""] => "no signing secret given",
      [BODY, header, nil] => "no signing secret given",
      [BODY, nil, SECRET] => "no X-QRdx-Signature header",
      [BODY, "", SECRET] => "no X-QRdx-Signature header",
      [BODY, ["t=1"], SECRET] => "isn't a String",
      [BODY, "v1=#{"0" * 64}", SECRET] => "has no timestamp",
      [BODY, "t=#{T}", SECRET] => "has no v1 signature",
      [BODY, "t=#{T - 1000},v1=#{"0" * 64}", SECRET] => "outside the tolerance",
      ["#{BODY} ", header, SECRET] => "doesn't match"
    }.each do |(payload, given, secret), reason|
      error = assert_raises(Qrdx::InvalidSignatureError) { Qrdx::Webhook.verify!(payload, given, secret, now: NOW) }

      assert_includes error.message, reason
    end
  end

  def test_bytes_that_arent_utf8_are_refused_never_raised
    header = Qrdx::Webhook.sign(BODY, SECRET, timestamp: T)
    [
      "#{header}\xFF".b,
      "\xFF\xFE#{header}".b,
      "t=#{T},v1=\xC3\x28".b,
      "#{header}\xE9".dup.force_encoding(Encoding::ISO_8859_1)
    ].each do |given|
      Qrdx::Webhook.valid?(BODY, given, SECRET, now: NOW)
    end

    assert Qrdx::Webhook.valid?(BODY, "\xFF\xFE,#{header}".b, SECRET, now: NOW)
    refute Qrdx::Webhook.valid?(BODY, "t=#{T},v1=#{"\xFF" * 64}".b, SECRET, now: NOW)
    refute Qrdx::Webhook.valid?("#{BODY}\xFF".b, header, SECRET, now: NOW)
  end

  def test_a_header_in_another_encoding_is_read_as_text
    header = Qrdx::Webhook.sign(BODY, SECRET, timestamp: T)

    assert Qrdx::Webhook.valid?(BODY, "\u00A0#{header}".encode(Encoding::ISO_8859_1), SECRET, now: NOW)
  end

  def test_the_clock_defaults_to_now
    body = '{"id":"evt_now"}'

    assert Qrdx::Webhook.valid?(body, Qrdx::Webhook.sign(body, SECRET), SECRET)
    refute Qrdx::Webhook.valid?(body, Qrdx::Webhook.sign(body, SECRET, timestamp: Time.now.to_i - 301), SECRET)
    assert Qrdx::Webhook.valid?(body, Qrdx::Webhook.sign(body, SECRET, timestamp: Time.now.to_i - 301), SECRET,
                                tolerance: 600)
  end

  def test_now_may_be_a_time
    header = Qrdx::Webhook.sign(BODY, SECRET, timestamp: T)

    assert Qrdx::Webhook.valid?(BODY, header, SECRET, now: Time.at(T + 299))
    refute Qrdx::Webhook.valid?(BODY, header, SECRET, now: Time.at(T + 301))
  end

  def test_construct_event
    header = Qrdx::Webhook.sign(BODY, SECRET, timestamp: T)
    event = Qrdx::Webhook.construct_event(BODY, header, SECRET, now: NOW)

    assert_instance_of Qrdx::WebhookEvent, event
    assert_equal "evt_1", event.id
    assert_equal "scan.created", event.type
    assert_equal({ "codeId" => "cmc1" }, event.data)
    assert_raises(Qrdx::InvalidSignatureError) { Qrdx::Webhook.construct_event("#{BODY} ", header, SECRET, now: NOW) }
  end

  def test_a_signed_body_that_isnt_json
    header = Qrdx::Webhook.sign("not json", SECRET, timestamp: T)

    assert_raises(Qrdx::DecodeError) { Qrdx::Webhook.construct_event("not json", header, SECRET, now: NOW) }
  end

  def test_the_payload_must_be_the_raw_string
    header = Qrdx::Webhook.sign(BODY, SECRET, timestamp: T)

    assert_raises(ArgumentError) { Qrdx::Webhook.verify!(JSON.parse(BODY), header, SECRET, now: NOW) }
    assert_raises(ArgumentError) { Qrdx::Webhook.valid?(nil, header, SECRET, now: NOW) }
  end

  def test_the_server_cases_hold_for_a_frozen_header
    item = FIXTURE.fetch("cases").find { |each| each["name"] == "spaces around parts" }

    assert Qrdx::Webhook.valid?(BODY, item.fetch("header").dup.freeze, SECRET, now: NOW)
  end

  def test_names
    assert_equal "X-QRdx-Signature", Qrdx::Webhook::HEADER
    assert_equal "HTTP_X_QRDX_SIGNATURE", Qrdx::Webhook::RACK_HEADER
    assert_equal 300, Qrdx::Webhook::DEFAULT_TOLERANCE
  end
end
