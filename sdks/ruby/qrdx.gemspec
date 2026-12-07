# frozen_string_literal: true

require_relative "lib/qrdx/version"

Gem::Specification.new do |spec|
  spec.name = "qrdx"
  spec.version = Qrdx::VERSION
  spec.authors = ["Ritesh Bucha and QRdx contributors"]
  spec.email = ["support@qrdx.dev"]

  spec.summary = "A Ruby client for the QRdx REST API: dynamic QR codes, scans, barcodes, webhooks and QR images."
  spec.description = <<~TEXT.tr("\n", " ").strip
    The QRdx REST API (https://api.qrdx.dev/v1) from Ruby: create and edit dynamic QR codes, read their scans,
    render QR codes and barcodes as images, and check the signatures of QRdx webhooks. Standard library only.
  TEXT
  spec.homepage = "https://qrdx.dev"
  spec.license = "MIT"
  spec.required_ruby_version = ">= 3.3"

  spec.metadata = {
    "homepage_uri" => spec.homepage,
    "source_code_uri" => "https://github.com/qrdxinc/qrdx/tree/main/sdks/ruby",
    "changelog_uri" => "https://github.com/qrdxinc/qrdx/blob/main/sdks/ruby/CHANGELOG.md",
    "bug_tracker_uri" => "https://github.com/qrdxinc/qrdx/issues",
    "documentation_uri" => "https://qrdx.dev/docs/developers/sdks/ruby",
    "rubygems_mfa_required" => "true"
  }

  spec.files = Dir.glob(%w[lib/**/*.rb sig/**/*.rbs README.md CHANGELOG.md LICENSE], base: __dir__)
  spec.require_paths = ["lib"]
end
