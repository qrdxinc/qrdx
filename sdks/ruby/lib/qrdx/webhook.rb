# frozen_string_literal: true

require "json"
require "openssl"

module Qrdx
  # Checking that a webhook delivery came from QRdx (https://qrdx.dev/docs/webhooks#verify-signatures).
  #
  # Each delivery carries +X-QRdx-Signature: t=<timestamp>,v1=<hex>+, where +v1+ is the
  # HMAC-SHA256 of +<timestamp>.<raw body>+ with the endpoint's signing secret. The check reads
  # the header as QRdx's own check does: any +v1+ in it may match, +t+ is ASCII digits, and a
  # malformed header is refused with InvalidSignatureError, never another exception.
  module Webhook
    HEADER = "X-QRdx-Signature"
    # The header as Rack puts it in +env+.
    RACK_HEADER = "HTTP_X_QRDX_SIGNATURE"
    DEFAULT_TOLERANCE = 300

    # JavaScript's String#trim removes these (WhiteSpace and LineTerminator), and so does the check.
    SPACE = "\t\n\v\f\r \u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
    LEADING_SPACE = /\A[#{SPACE}]+/
    TRAILING_SPACE = /[#{SPACE}]+\z/
    private_constant :SPACE, :LEADING_SPACE, :TRAILING_SPACE

    module_function

    # Raises InvalidSignatureError unless +header+ signs +payload+ with +secret+; returns true.
    #
    # +payload+ is the raw request body, before any JSON parsing; +header+ is +X-QRdx-Signature+.
    # Timestamps more than +tolerance+ seconds from +now+ (five minutes by default) are refused.
    def verify!(payload, header, secret, tolerance: DEFAULT_TOLERANCE, now: Time.now)
      check_arguments(payload, header, secret, tolerance)
      found, received = parse(header.to_s)
      timestamp = check_timestamp(found, received, tolerance, now)
      expected = signature(payload, secret.to_s, timestamp)
      return true if received.any? { |value| secure_compare(value, expected) }

      raise InvalidSignatureError, "the signature doesn't match (hash the raw body, with the current secret)"
    end

    # verify! as true or false.
    def valid?(payload, header, secret, tolerance: DEFAULT_TOLERANCE, now: Time.now)
      verify!(payload, header, secret, tolerance:, now:)
    rescue InvalidSignatureError
      false
    end

    # Verifies the delivery, then returns its body as a WebhookEvent (+id+, +type+, +created_at+, +data+).
    def construct_event(payload, header, secret, tolerance: DEFAULT_TOLERANCE, now: Time.now)
      verify!(payload, header, secret, tolerance:, now:)
      body = begin
        JSON.parse(payload.dup.force_encoding(Encoding::UTF_8), freeze: true)
      rescue JSON::ParserError, EncodingError => e
        raise DecodeError, "the delivery is signed but isn't JSON (#{e.message})"
      end
      WebhookEvent.from_api(body)
    end

    # A signature header for +payload+, as QRdx sends it (for your own tests).
    def sign(payload, secret, timestamp: Time.now.to_i)
      "t=#{timestamp},v1=#{signature(payload, secret, timestamp)}"
    end

    # The hex +v1+ HMAC-SHA256 of +<timestamp>.<payload>+.
    def signature(payload, secret, timestamp)
      OpenSSL::HMAC.hexdigest("SHA256", secret.b, "#{timestamp}.".b + payload.b)
    end

    def check_arguments(payload, header, secret, tolerance)
      raise ArgumentError, "payload must be the raw body, as a String" unless payload.is_a?(String)
      raise ArgumentError, "tolerance must be a number of seconds" unless tolerance.is_a?(Numeric)
      raise InvalidSignatureError, "no signing secret given" if !secret.is_a?(String) || secret.empty?
      raise InvalidSignatureError, "no #{HEADER} header" if header.nil? || header == ""
      raise InvalidSignatureError, "#{HEADER} isn't a String" unless header.is_a?(String)
    end

    # The timestamp, if it's there, with a v1, and within the tolerance.
    def check_timestamp(timestamp, received, tolerance, now)
      raise InvalidSignatureError, "#{HEADER} has no timestamp" if timestamp.nil?
      raise InvalidSignatureError, "#{HEADER} has no v1 signature" if received.empty?
      return timestamp if timestamp.finite? && (now.to_f - timestamp).abs <= tolerance

      raise InvalidSignatureError, "the timestamp is outside the tolerance (check the server's clock)"
    end

    # The header's timestamp and every +v1+ value, read as QRdx's own check reads them:
    # split on commas, trim, then +key=value+ up to a second "=".
    def parse(header)
      timestamp = nil # : (Integer | Float)?
      received = [] # : Array[String]
      text(header).each_line(",", chomp: true) do |part|
        part = part.sub(LEADING_SPACE, "").sub(TRAILING_SPACE, "")
        key, rest = part.split("=", 2)
        value = rest&.split("=", 2)&.first
        next if value.nil? || value.empty?

        timestamp = number(value) if key == "t" && value.match?(/\A[0-9]+\z/)
        received << value if key == "v1"
      end
      [timestamp, received]
    end

    # The header as UTF-8 text; bytes that aren't UTF-8 become U+FFFD, which matches nothing.
    def text(header)
      value = header.dup
      unless [Encoding::UTF_8, Encoding::BINARY, Encoding::US_ASCII].include?(value.encoding)
        value = value.encode(Encoding::UTF_8, invalid: :replace, undef: :replace, replace: "\uFFFD")
      end
      value.force_encoding(Encoding::UTF_8)
      value.valid_encoding? ? value : value.scrub("\uFFFD")
    end

    # The digits as a number of seconds, as JavaScript's Number() reads them for any timestamp a
    # tolerance can accept (leading zeros dropped). Past 15 digits it's beyond any clock: Infinity.
    def number(digits)
      digits = digits.sub(/\A0+(?=[0-9])/, "")
      digits.length > 15 ? Float::INFINITY : Integer(digits, 10)
    end

    # Constant-time comparison of two signatures' UTF-8 bytes.
    def secure_compare(given, expected)
      given = given.b
      given.bytesize == expected.bytesize && OpenSSL.fixed_length_secure_compare(given, expected.b)
    end

    private_class_method :check_arguments, :check_timestamp, :parse, :text, :number, :secure_compare
  end
end
