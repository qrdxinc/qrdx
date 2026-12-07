# frozen_string_literal: true

require "time"

module Qrdx
  # When a request is tried again, and after how long.
  # @api private
  module Retries
    # 5xx answers worth another try when the request is safe to repeat
    STATUSES = [500, 502, 503, 504].freeze

    module_function

    # Seconds to wait before attempt +attempt+ + 1, or nil to stop. +response+ is nil when the
    # request got no answer (a dropped connection or a timeout).
    def delay(request, attempt, response, max_retries:, max_retry_wait:)
      return nil if attempt >= max_retries
      return request.retry_safe ? backoff(attempt) : nil if response.nil?

      after = parse_retry_after(response.headers["retry-after"])
      if response.status == 429
        # Always worth another try, unless the API asks for a longer wait than the cap
        return after.nil? ? backoff(attempt) : (after if after <= max_retry_wait)
      end
      return nil unless STATUSES.include?(response.status) && request.retry_safe

      after.nil? ? backoff(attempt) : [after, max_retry_wait].min
    end

    # 1, 2, 4, then 8 seconds, each up to a quarter longer at random.
    def backoff(attempt)
      [2.0**attempt, 8.0].min * (1 + (rand * 0.25))
    end

    # +Retry-After+ in seconds, from a number or an HTTP date; nil when absent or unreadable.
    def parse_retry_after(value, now: Time.now)
      return nil if value.nil? || value.strip.empty?
      return [value.to_f, 0.0].max if value.match?(/\A\s*-?\d+(?:\.\d+)?\s*\z/)

      [Time.httpdate(value.strip) - now, 0.0].max
    rescue ArgumentError
      nil
    end
  end
end
