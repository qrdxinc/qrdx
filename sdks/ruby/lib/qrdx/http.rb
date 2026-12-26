# frozen_string_literal: true

require "json"
require "net/http"
require "openssl"
require "uri"
require "zlib"

module Qrdx
  # An HTTP answer as an adapter hands it to the client: the status, the headers (lowercase
  # names, values as Strings) and the body (a binary String).
  Response = Data.define(:status, :headers, :body)

  # The HTTP adapter the client uses unless given another: Net::HTTP, one connection per
  # request, so a client can be shared between threads.
  #
  # An adapter is any object with +call(verb:, url:, headers:, body:, timeout:)+ that returns a
  # Qrdx::Response and raises Qrdx::ConnectionError (or one of NETWORK_ERRORS) when the
  # request didn't get an answer.
  class NetHTTPAdapter
    # What Net::HTTP raises when a request gets no answer.
    NETWORK_ERRORS = [
      IOError, SystemCallError, SocketError, Timeout::Error, OpenSSL::SSL::SSLError,
      Net::HTTPBadResponse, Net::ProtocolError, Zlib::Error
    ].freeze

    # The Net::HTTP request class for each verb the API uses
    REQUESTS = {
      "GET" => Net::HTTP::Get, "POST" => Net::HTTP::Post, "PATCH" => Net::HTTP::Patch,
      "PUT" => Net::HTTP::Put, "DELETE" => Net::HTTP::Delete
    }.freeze

    def call(verb:, url:, headers:, body:, timeout:)
      uri = URI(url) # : URI::HTTP
      http = Net::HTTP.new(uri.hostname.to_s, uri.port)
      http.use_ssl = uri.scheme == "https"
      http.open_timeout = timeout
      http.read_timeout = timeout
      http.write_timeout = timeout
      request = REQUESTS.fetch(verb).new(uri.request_uri, headers)
      request.body = body unless body.nil?
      response = http.start { |connection| connection.request(request) }
      Response.new(status: response.code.to_i, headers: response.each_header.to_h, body: response.body.to_s.b)
    end
  end

  # One API call: what to send, and how to read the answer. +auth+ is :required, :optional
  # (sent when the client has a key) or :none (never sent). +retry_safe+ says whether a 5xx or a
  # dropped connection may be retried; a 429 always may.
  # @api private
  Request = Data.define(:verb, :path, :query, :body, :headers, :auth, :retry_safe, :timeout, :parse)

  # @api private
  class Request
    def self.build(verb, path, parse, query: {}, body: nil, headers: {}, auth: :required, retry_safe: nil, timeout: nil)
      new(
        verb:, path:, parse:, body:, auth:, timeout:,
        query: query.compact,
        headers: headers.compact,
        # GET, PATCH and DELETE are safe to repeat; a POST only when the call says so
        retry_safe: retry_safe.nil? ? %w[GET PATCH DELETE].include?(verb) : retry_safe
      )
    end
  end

  # How a request reads its answer.
  # @api private
  module Parse
    module_function

    def json(response)
      JSON.parse(response.body.dup.force_encoding(Encoding::UTF_8), freeze: true)
    rescue JSON::ParserError, EncodingError => e
      raise DecodeError, "the API answered #{response.status} with a body that isn't JSON (#{e.message})"
    end

    def field(response, name)
      body = json(response)
      unless body.is_a?(Hash) && body.key?(name)
        raise DecodeError,
              "the API answered #{response.status} without \"#{name}\""
      end

      body[name]
    end

    def list_of(model, value)
      raise DecodeError, "expected a JSON array of #{model.name}, got #{value.class}" unless value.is_a?(Array)

      value.map { |item| model.from_api(item) }
    end

    # +{ "data": { … } }+
    def data(model)
      ->(response) { model.from_api(field(response, "data")) }
    end

    # +{ "data": [ … ] }+
    def list(model)
      ->(response) { list_of(model, field(response, "data")) }
    end

    # +{ "data": [ … ], "pagination": { "total", "limit", "offset" } }+
    def page(model)
      lambda do |response|
        body = json(response)
        pagination = body.is_a?(Hash) ? body["pagination"] : nil
        total, limit, offset = pagination.values_at("total", "limit", "offset") if pagination.is_a?(Hash)
        unless [total, limit, offset].all?(Integer)
          raise DecodeError, "the API answered #{response.status} without a pagination object"
        end

        Page.new(data: list_of(model, body["data"]), total:, limit:, offset:, raw: body)
      end
    end

    # The whole body is the object.
    def body(model)
      ->(response) { model.from_api(json(response)) }
    end

    # The answer's `data`, left as JSON.
    def data_json
      ->(response) { field(response, "data") }
    end

    # The whole body is a list.
    def array(model)
      ->(response) { list_of(model, json(response)) }
    end

    def image
      lambda do |response|
        type = response.headers["content-type"] || "application/octet-stream"
        Image.new(data: response.body, content_type: type)
      end
    end

    def nothing
      ->(_response) {}
    end
  end
end
