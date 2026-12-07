# frozen_string_literal: true

# Checks an installed qrdx gem, outside Bundler and this folder's lib: it renders through the gem's
# own Net::HTTP adapter against a local server that answers GET /v1/qr with the document's SVG
# example, and checks a webhook signature.
#
#   gem build qrdx.gemspec && gem install --local qrdx-*.gem
#   ruby test/install_check.rb ../../apps/app/public/openapi.json

require "json"
require "socket"
require "qrdx"

document = JSON.parse(File.read(ARGV.fetch(0)))
svg = document.dig("paths", "/qr", "get", "responses", "200", "content", "image/svg+xml", "example")
server = TCPServer.new("127.0.0.1", 0)
seen = Thread::Queue.new
Thread.new do
  loop do
    socket = server.accept
    line = socket.gets.to_s.strip
    headers = {}
    while (header = socket.gets) && header != "\r\n"
      name, value = header.split(":", 2)
      headers[name.downcase] = value.strip
    end
    seen << [line, headers["authorization"]]
    socket.write("HTTP/1.1 200 OK\r\nContent-Type: image/svg+xml\r\nContent-Length: #{svg.bytesize}\r\n" \
                 "Connection: close\r\n\r\n#{svg}")
    socket.close
  end
rescue IOError
  nil
end

client = Qrdx::Client.new(api_key: "qrdx_#{"0" * 40}", base_url: "http://127.0.0.1:#{server.addr[1]}/v1")
image = client.render("https://qrdx.dev", format: "svg", size: 256, fg_color: "#1d4ed8")
line, authorization = seen.pop
server.close

puts "qrdx #{Qrdx::VERSION} from #{Gem.loaded_specs.fetch("qrdx").full_gem_path}"
puts "mock got: #{line} (Authorization: #{authorization.inspect})"
puts "rendered #{image.data.bytesize} bytes of #{image.content_type}: #{image.text[0, 60]}…"
raise "the image isn't the document's example" unless image.text == svg
raise "GET /qr sent the key" unless authorization.nil?

header = Qrdx::Webhook.sign('{"id":"evt_1"}', "whsec_check")
puts "webhook check: #{Qrdx::Webhook.valid?('{"id":"evt_1"}', header, "whsec_check")}"
