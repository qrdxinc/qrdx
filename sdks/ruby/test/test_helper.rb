# frozen_string_literal: true

# Tests never read a real key or call the live API: the environment's QRdx variables are
# cleared, and every client sends its requests to MockAPI.
ENV.delete("QRDX_API_KEY")
ENV.delete("QRDX_BASE_URL")

$LOAD_PATH.unshift File.expand_path("../lib", __dir__)
require "qrdx"
require "minitest/autorun"
require_relative "support/mock_api"
require_relative "support/calls"
require_relative "support/models_rbs"

module QrdxTest
  # A fake key, in the shape of a real one
  KEY = "qrdx_#{"0" * 40}".freeze

  # The waits a client asked for between retries.
  class Sleeps
    attr_reader :seconds

    def initialize
      @seconds = []
    end

    def call(seconds)
      @seconds << seconds
    end
  end

  def mock
    @mock ||= MockAPI.new
  end

  def sleeps
    @sleeps ||= Sleeps.new
  end

  def client(api_key: KEY, **)
    Qrdx::Client.new(api_key:, base_url: MockAPI::BASE_URL, adapter: mock, sleep: sleeps, **)
  end

  # Sets environment variables for the block, then puts them back.
  def with_env(values)
    saved = values.keys.to_h { |name| [name, ENV.fetch(name, nil)] }
    values.each { |name, value| value.nil? ? ENV.delete(name) : ENV.store(name, value) }
    yield
  ensure
    saved.each { |name, value| value.nil? ? ENV.delete(name) : ENV.store(name, value) }
  end

  # The document's error examples: [operation id, status, example name, body]
  def self.error_examples
    MockAPI.operations.flat_map do |operation|
      operation.spec.fetch("responses").flat_map do |status, response|
        next [] unless status.match?(/\A[45]/)

        media = MockAPI.resolve(response).dig("content", "application/json")
        next [] if media.nil?

        examples = if media.key?("example")
                     { "example" => { "value" => media["example"] } }
                   else
                     media.fetch("examples",
                                 {})
                   end
        examples.map { |name, example| [operation.id, status.to_i, name, MockAPI.resolve(example).fetch("value")] }
      end
    end
  end
end
