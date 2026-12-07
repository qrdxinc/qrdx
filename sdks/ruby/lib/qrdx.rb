# frozen_string_literal: true

# The QRdx REST API from Ruby: dynamic QR codes, scans, barcodes, webhooks and QR images.
#
#   require "qrdx"
#
#   client = Qrdx::Client.new(api_key: ENV.fetch("QRDX_API_KEY"))
#   code = client.codes.create(destination_url: "https://example.com/menu", title: "Menu")
#   client.render(code.short_link, format: "png").save("menu.png")
#
# https://qrdx.dev/docs/developers/sdks/ruby
module Qrdx
end

require_relative "qrdx/version"
require_relative "qrdx/errors"
require_relative "qrdx/model"
require_relative "qrdx/models"
require_relative "qrdx/image"
require_relative "qrdx/style"
require_relative "qrdx/http"
require_relative "qrdx/retries"
require_relative "qrdx/resources"
require_relative "qrdx/client"
require_relative "qrdx/webhook"
