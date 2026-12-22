# frozen_string_literal: true

require_relative "test_helper"

# Every operation of the document, called through the client against the mock, which checks the
# request against the document and answers with its examples.
class OperationsTest < Minitest::Test
  include QrdxTest

  def test_the_document_has_32_operations_and_each_has_a_call
    ids = MockAPI.operations.map(&:id)

    assert_equal 32, ids.size
    assert_equal ids.sort, CALLS.keys.sort
  end

  QrdxTest::CALLS.each do |id, (kind, call)|
    define_method(:"test_#{id}") do
      result = call.call(client)

      assert_equal [id], mock.operation_ids
      assert_kind_of kind, result
    end
  end

  def test_every_operation_is_called_once_through_the_client
    api = client
    CALLS.each_value { |(_, call)| call.call(api) }

    assert_equal MockAPI.operations.map(&:id).sort, mock.operation_ids.sort
  end

  # What each call reads matches the document's example, field by field.

  def test_a_code_reads_every_field_of_the_example
    code = client.codes.get("cm5code0spring0menu00001")
    example = example_data("getCode")

    assert_equal example, code.raw
    assert_equal example["shortLink"], code.short_link
    assert_equal example["destinationUrl"], code.destination_url
    assert_equal example["scanCount"], code.scan_count
    assert_equal example["style"], code.style
    assert_equal example["frozen"], code.frozen
    assert_equal example["domain"].nil?, code.domain.nil?
  end

  def test_a_page_of_codes
    page = client.codes.list(limit: 20)
    example = example_body("listCodes")

    assert_equal example["data"].size, page.size
    assert_equal example.dig("pagination", "total"), page.total
    assert_equal example["data"].map { |item| item["id"] }, page.map(&:id)
    assert_equal example, page.raw
  end

  def test_scan_analytics_read_their_rows
    scans = client.codes.scans("cm5code0spring0menu00001", range: "7d", limit: 50)
    example = example_data("getCodeScans")

    assert_equal example["total"], scans.total
    assert_equal example["series"].map { |row| row["count"] }, scans.series.map(&:count)
    assert_equal example["countries"].map { |row| row["value"] }, scans.countries.map(&:value)
    assert_equal example.dig("sources", "qr"), scans.sources&.qr
    assert_equal example, scans.raw
  end

  def test_health_reads_the_report
    report = client.codes.health(type: "destination", severity: "critical", limit: 20)
    example = example_data("getCodeHealth")

    assert_equal({ "type" => "destination", "severity" => "critical", "limit" => "20" }, mock.last.query)
    assert_equal example["total"], report.total
    assert_equal example.dig("summary", "codes"), report.summary.codes
    assert_equal example.dig("summary", "issues", "critical"), report.summary.issues.critical
    assert_equal example.dig("summary", "destinations", "available"), report.summary.destinations.available
    assert_equal [], report.paused
    assert_equal example, report.raw
  end

  def test_health_reads_each_issue
    issue = client.codes.health.issues.first
    example = example_data("getCodeHealth")

    assert_empty mock.last.query

    assert_equal example.dig("issues", 0, "reason"), issue.reason
    assert_equal example.dig("issues", 0, "detail", "status"), issue.detail.status
    assert_equal example.dig("issues", 0, "scans30d"), issue.scans30d
    assert_equal example.dig("issues", 0, "fix", "url"), issue.fix.url
  end

  def test_create_many_returns_every_code
    codes = client.codes.create_many(
      [{ destination_url: "https://example.com/a", title: "A" }, { "destinationUrl" => "https://example.com/b" }]
    )
    sent = mock.last.json

    assert_equal [{ "destinationUrl" => "https://example.com/a", "title" => "A" },
                  { "destinationUrl" => "https://example.com/b" }], sent
    assert(codes.all?(Qrdx::Code))
    assert_equal example_body("createCodes", "several")["data"].size, codes.size
  end

  def test_a_conversion_value_as_a_big_decimal_is_sent_as_its_digits
    require "bigdecimal"
    client.conversions.create(code: "cm5code0spring0menu00001", name: "purchase", value: BigDecimal("19.90"))

    assert_equal "19.9", mock.last.json["value"]
  end

  def test_a_conversion_sends_its_metadata
    client.conversions.create(sid: "s_1", name: "signup", value: 5, metadata: { plan: "pro", seats: 3, trial: true })

    assert_equal({ "sid" => "s_1", "name" => "signup", "value" => 5,
                   "metadata" => { "plan" => "pro", "seats" => 3, "trial" => true } }, mock.last.json)
  end

  def test_create_sends_the_style_in_camel_case
    client.codes.create(destination_url: "https://example.com", style: { body_pattern: "rounded", fg_color: "#111111" })

    assert_equal({ "destinationUrl" => "https://example.com",
                   "style" => { "bodyPattern" => "rounded", "fgColor" => "#111111" } }, mock.last.json)
    assert_nil mock.last.headers["prefer"]
  end

  SUMMARY_FIELDS = %w[createdAt defaultShortLink destinationUrl id nfcLink shortLink slug status title].freeze

  def test_create_many_minimal_returns_code_summaries
    summaries = client.codes.create_many_minimal([{ destination_url: "https://example.com/a" }],
                                                 idempotency_key: "batch-1")
    example = example_body("createCodes", "severalMinimal").fetch("data")

    assert_equal "return=minimal", mock.last.headers["prefer"]
    assert_equal "batch-1", mock.last.headers["idempotency-key"]
    assert_equal SUMMARY_FIELDS, example.first.keys.sort
    assert_equal SUMMARY_FIELDS, Qrdx::CodeSummary::FIELDS.values.sort
    assert_equal 1, summaries.size
    summary = summaries.first

    assert_instance_of Qrdx::CodeSummary, summary
    assert_equal example.first, summary.raw
    Qrdx::CodeSummary::FIELDS.each { |field, key| assert_equal example.first.fetch(key), summary.public_send(field) }
    refute_respond_to summary, :style
    refute_respond_to summary, :scan_count
  end

  def test_create_many_returns_full_codes_without_prefer
    codes = client.codes.create_many([{ destination_url: "https://example.com/a" }])

    assert_nil mock.last.headers["prefer"]
    assert_instance_of Qrdx::Code, codes.first
    assert_kind_of Integer, codes.first.scan_count
  end

  def test_update_sends_only_what_is_passed_and_nil_clears
    client.codes.update("cm1", title: nil, archived: true)

    assert_equal({ "title" => nil, "archived" => true }, mock.last.json)
    assert_equal "PATCH", mock.last.verb
  end

  def test_link_preview_is_read_and_sent
    preview = client.codes.get("cm1").link_preview

    assert_instance_of Qrdx::LinkPreview, preview
    assert_equal "Spring menu", preview.title

    client.codes.create(destination_url: "https://example.com", link_preview: { title: "Menu", image: nil })

    assert_equal({ "title" => "Menu", "image" => nil }, mock.last.json["linkPreview"])

    client.codes.create_many([{ destination_url: "https://example.com/a", link_preview: preview }])

    assert_equal preview.raw, mock.last.json.first["linkPreview"]

    client.codes.update("cm1", link_preview: preview)

    assert_equal({ "linkPreview" => preview.raw }, mock.last.json)

    client.codes.update("cm1", link_preview: nil)

    assert_equal({ "linkPreview" => nil }, mock.last.json)
  end

  def test_age_gate_is_read_and_sent
    assert_nil client.codes.get("cm1").age_gate

    api = {
      "age" => { "minimum" => 21, "answer" => "birth-date", "underAgeUrl" => nil },
      "notice" => {
        "title" => nil, "message" => "Contains alcohol", "checkbox" => { "label" => "I agree" },
        "continueLabel" => nil, "leave" => { "label" => "Back", "url" => "https://example.com" }
      },
      "logo" => "https://example.com/logo.png"
    }
    gate = Qrdx::AgeGate.from_api(api)

    assert_equal 21, gate.age.minimum
    assert_equal "I agree", gate.notice.checkbox.label
    assert_equal "https://example.com", gate.notice.leave.url

    client.codes.create(
      destination_url: "https://example.com",
      age_gate: { age: { minimum: 18, under_age_url: "https://example.com/young" }, notice: nil }
    )

    assert_equal(
      { "age" => { "minimum" => 18, "underAgeUrl" => "https://example.com/young" }, "notice" => nil },
      mock.last.json["ageGate"]
    )

    client.codes.create_many([{ destination_url: "https://example.com/a", age_gate: gate }])

    assert_equal api, mock.last.json.first["ageGate"]

    client.codes.update("cm1", age_gate: gate)

    assert_equal({ "ageGate" => api }, mock.last.json)

    client.codes.update("cm1", age_gate: nil)

    assert_equal({ "ageGate" => nil }, mock.last.json)
  end

  def test_barcode_options_in_snake_case_or_as_read
    client.barcodes.create(format: "ean13", value: "4006381333931", options: { show_text: false, bar_height_mm: 15 })

    assert_equal({ "showText" => false, "barHeightMm" => 15 }, mock.last.json["options"])

    options = client.barcodes.get("bc_1").options
    client.barcodes.update("bc_1", options:, folder_id: nil)

    assert_equal({ "options" => options.raw, "folderId" => nil }, mock.last.json)
  end

  def test_hook_samples_are_webhook_events
    events = client.hooks.samples("code.updated")

    assert_equal "code.updated", mock.last.query["event"]
    assert(events.all?(Qrdx::WebhookEvent))
    assert_equal "code.updated", events.first.type
  end

  def test_a_created_hook_has_its_secret
    hook = client.hooks.create(target_url: "https://example.com/hooks/qrdx", events: "scan.created")

    assert_equal({ "target_url" => "https://example.com/hooks/qrdx", "events" => ["scan.created"] }, mock.last.json)
    refute_nil hook.secret
  end

  def test_art_reads_the_image_and_the_credits
    result = client.art.create(code: "cm5code0spring0menu00001", style: "watercolor", seed: 7)
    example = example_body("createArt")

    assert_equal({ "code" => "cm5code0spring0menu00001", "style" => "watercolor", "seed" => 7 }, mock.last.json)
    assert_equal example.dig("data", "imageUrl"), result.data.image_url
    assert_equal example.dig("credits", "remaining"), result.credits&.remaining
  end

  def test_art_as_png
    image = client.art.create_png(text: "https://qrdx.dev", negative_prompt: "text")

    assert_equal({ "format" => "png" }, mock.last.query)
    assert_equal({ "text" => "https://qrdx.dev", "negativePrompt" => "text" }, mock.last.json)
    assert_equal "image/png", image.content_type
  end

  def test_a_deleted_barcode_went_to_the_trash
    deleted = client.barcodes.delete("bc_1")

    assert deleted.trashed
  end

  def test_a_barcode_reads_its_options
    barcode = client.barcodes.get("bc_1")
    example = example_data("getBarcode")

    assert_equal example.dig("options", "showText"), barcode.options.show_text
    assert_equal example.dig("options", "barHeightMm"), barcode.options.bar_height_mm
  end

  def test_a_community_item_reads_its_creator
    item = client.community.get("theme:bistro-ink")
    example = example_data("getCommunityItem")

    assert_equal example.dig("creator", "name"), item.creator.name
    assert_equal example["style"], item.style
  end

  private

  def example_body(id, name = nil)
    operation = MockAPI.operation(id)
    status, response = operation.spec["responses"].select { |code, _| code.start_with?("2") }.min_by(&:first)
    media = MockAPI.resolve(response).dig("content", "application/json")
    raise "no JSON example for #{id} #{status}" if media.nil?

    return media["example"] if media.key?("example")

    examples = media.fetch("examples")
    MockAPI.resolve(name ? examples.fetch(name) : examples.values.first).fetch("value")
  end

  def example_data(id)
    example_body(id).fetch("data")
  end
end
