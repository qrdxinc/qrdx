# frozen_string_literal: true

require "socket"
require "stringio"
require "zlib"
require_relative "test_helper"

# The default adapter, Net::HTTP, against a small HTTP server on 127.0.0.1.
class NetHTTPAdapterTest < Minitest::Test
  include QrdxTest

  # Answers each connection with what the handler returns, and keeps what it was sent.
  class LocalServer
    attr_reader :requests, :port

    def initialize(&handler)
      @server = TCPServer.new("127.0.0.1", 0)
      @port = @server.addr[1]
      @requests = Thread::Queue.new
      @thread = Thread.new do
        loop { serve(@server.accept, handler) }
      rescue IOError, Errno::EBADF
        nil
      end
    end

    def base_url
      "http://127.0.0.1:#{port}/v1"
    end

    def close
      @server.close
      @thread.join(2)
    end

    private

    def serve(socket, handler)
      line = socket.gets.to_s.strip
      headers = {}
      while (header = socket.gets) && header != "\r\n"
        name, value = header.split(":", 2)
        headers[name.downcase] = value.strip
      end
      length = headers["content-length"].to_i
      body = length.positive? ? socket.read(length) : nil
      request = { line:, headers:, body: }
      @requests << request
      status, extra, text = handler.call(request)
      head = extra.merge("Content-Length" => text.bytesize, "Connection" => "close")
      socket.write("HTTP/1.1 #{status} Answer\r\n#{head.map { |name, value| "#{name}: #{value}\r\n" }.join}\r\n")
      socket.write(text)
    rescue Errno::EPIPE, Errno::ECONNRESET
      nil
    ensure
      socket.close
    end
  end

  PROFILE = { "data" => { "id" => "u1", "name" => "Ada", "email" => "ada@example.com", "image" => nil } }.freeze

  def serve(&handler)
    @server = LocalServer.new(&handler)
  end

  def teardown
    @server&.close
  end

  def api(**options)
    Qrdx::Client.new(api_key: KEY, base_url: @server.base_url, sleep: sleeps, **options)
  end

  def test_a_get_with_its_query_and_headers
    serve do |request|
      [200, { "Content-Type" => "application/json" }, request[:line].include?("/community/") ? list : JSON.generate(PROFILE)]
    end
    profile = api.me
    page = api.community.list(q: "caf\u00E9 menu", limit: 5)
    me = @server.requests.pop
    request = @server.requests.pop

    assert_equal "Ada", profile.name
    assert_equal "GET /v1/me HTTP/1.1", me[:line]
    assert_equal "Bearer #{KEY}", me[:headers]["authorization"]
    assert_equal "GET /v1/community/items?q=caf%C3%A9+menu&limit=5 HTTP/1.1", request[:line]
    assert_nil request[:headers]["authorization"]
    assert_equal "qrdx-ruby/#{Qrdx::VERSION} ruby/#{RUBY_VERSION}", request[:headers]["user-agent"]
    assert_equal 1, page.total
  end

  def test_a_post_sends_json
    serve { [201, { "Content-Type" => "application/json" }, JSON.generate(created_hook)] }
    hook = api.hooks.create(target_url: "https://example.com/hooks/qrdx", events: %w[scan.created code.updated])
    request = @server.requests.pop

    assert_equal "POST /v1/hooks HTTP/1.1", request[:line]
    assert_equal "application/json", request[:headers]["content-type"]
    assert_equal "Bearer #{KEY}", request[:headers]["authorization"]
    assert_equal({ "target_url" => "https://example.com/hooks/qrdx", "events" => %w[scan.created code.updated] },
                 JSON.parse(request[:body]))
    assert_equal "whsec_abc", hook.secret
  end

  def test_binary_images_come_back_byte_for_byte
    png = "\x89PNG\r\n\x1A\n\x00\x00\x00\rIHDR\xFF\x00".b
    serve { [200, { "Content-Type" => "image/png" }, png] }
    image = api.render("https://qrdx.dev", format: "png")

    assert_equal png, image.data
    assert_equal "image/png", image.content_type
  end

  def test_a_gzip_answer_is_unpacked
    serve do
      packed = StringIO.new.tap { |io| Zlib::GzipWriter.wrap(io) { |gzip| gzip.write(JSON.generate(PROFILE)) } }.string
      [200, { "Content-Type" => "application/json", "Content-Encoding" => "gzip" }, packed]
    end

    assert_equal "ada@example.com", api.me.email
    assert_includes @server.requests.pop[:headers]["accept-encoding"], "gzip"
  end

  def test_an_error_answer
    serve do
      [429, { "Content-Type" => "application/json", "Retry-After" => "3600" },
       JSON.generate("code" => "RATE_LIMITED", "message" => "Daily quota used", "status" => 429)]
    end
    error = assert_raises(Qrdx::RateLimitError) { api.codes.list }

    assert_in_delta 3600.0, error.retry_after
    assert_equal "3600", error.headers["retry-after"]
  end

  def test_a_refused_connection_is_retried_then_raised
    serve { [200, {}, ""] }
    url = @server.base_url
    @server.close
    error = assert_raises(Qrdx::ConnectionError) do
      Qrdx::Client.new(api_key: KEY, base_url: url, sleep: sleeps).codes.get("cm1")
    end

    assert_kind_of SystemCallError, error.cause
    assert_equal 2, sleeps.seconds.size
  end

  def test_a_read_timeout
    serve do
      sleep 1.5
      [200, { "Content-Type" => "application/json" }, JSON.generate(PROFILE)]
    end
    error = assert_raises(Qrdx::ConnectionError) { api(timeout: 0.3, max_retries: 0).me }

    assert_kind_of Net::ReadTimeout, error.cause
  end

  private

  def list
    JSON.generate("data" => [], "pagination" => { "total" => 1, "limit" => 5, "offset" => 0 }, "notice" => "")
  end

  def created_hook
    { "id" => "hook_1", "target_url" => "https://example.com/hooks/qrdx", "events" => %w[scan.created code.updated],
      "event" => nil, "active" => true, "created_at" => "2026-12-07T09:00:00.000Z", "secret" => "whsec_abc" }
  end
end
