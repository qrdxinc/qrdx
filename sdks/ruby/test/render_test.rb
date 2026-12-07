# frozen_string_literal: true

require "tmpdir"
require_relative "test_helper"

# client.render (GET /qr) and the barcode images: the bytes, their content type, and what's sent.
class RenderTest < Minitest::Test
  include QrdxTest

  def style
    JSON.parse(mock.last.query.fetch("style"))
  end

  def test_render_returns_the_bytes_and_the_content_type
    image = client.render("https://qrdx.dev")

    assert_equal "image/svg+xml", image.content_type
    assert image.text.start_with?("<svg")
    assert_equal Encoding::BINARY, image.data.encoding
    assert_match(%r{\A#<Qrdx::Image image/svg\+xml, \d+ bytes>\z}, image.inspect)
  end

  def test_the_engine_defaults_fill_what_the_design_leaves_out
    client.render("https://qrdx.dev", fg_color: "#1d4ed8", body_pattern: "rounded")

    assert_equal({ "bodyPattern" => "rounded", "cornerEyePattern" => "gear", "cornerEyeDotPattern" => "circle",
                   "margin" => 0, "level" => "Q", "fgColor" => "#1d4ed8" }, style)
  end

  def test_no_defaults_with_an_item
    client.render("https://qrdx.dev", item: "theme:bistro-ink", fg_color: "#000000")

    assert_equal({ "fgColor" => "#000000" }, style)
    assert_equal "theme:bistro-ink", mock.last.query["item"]
  end

  def test_an_item_alone_sends_no_style
    client.render("https://qrdx.dev", item: "frame:wifi-card")

    refute mock.last.query.key?("style")
  end

  def test_the_apis_own_defaults
    client.render("https://qrdx.dev", engine_defaults: false)

    refute mock.last.query.key?("style")
    client.render("https://qrdx.dev", { "level" => "H" }, engine_defaults: false)

    assert_equal({ "level" => "H" }, style)
  end

  def test_a_design_hash_and_keywords_merge_and_the_keywords_win
    design = { "dotColor" => { "type" => "linear", "stops" => [{ "color" => "#1d4ed8", "offset" => 0 },
                                                                  { "color" => "#9333ea", "offset" => 100 }],
                               "angle" => 45 },
               :margin => 2, "level" => "M" }
    client.render("https://qrdx.dev", design, level: "H",
                                              eye_colors: { top_left: { outer: "#ff0000" } }, template_id: "t1")

    assert_equal "H", style["level"]
    assert_equal 2, style["margin"]
    assert_equal 45, style.dig("dotColor", "angle")
    assert_equal({ "topLeft" => { "outer" => "#ff0000" } }, style["eyeColors"])
    refute style.key?("templateId")
  end

  def test_a_saved_style_goes_back_as_it_is
    theme = client.themes.get("th_1")
    client.render("https://qrdx.dev", theme.style)

    theme.style.each { |key, value| assert_equal value, style[key], key }
  end

  def test_the_query
    client.render("https://qrdx.dev/menu?a=1&b=2", format: "png", size: 1024, frame: "banner-bottom",
                                                   frame_text: "Scan me", logo_icon: "wifi")
    query = mock.last.query

    assert_equal "https://qrdx.dev/menu?a=1&b=2", query["data"]
    assert_equal "png", query["format"]
    assert_equal "1024", query["size"]
    assert_equal "banner-bottom", query["frame"]
    assert_equal "Scan me", query["frameText"]
    assert_equal "wifi", query["logoIcon"]
  end

  def test_every_format_has_its_content_type
    MockAPI::QR_TYPES.each do |format, type|
      assert_equal type, client.render("x", format:).content_type
    end
  end

  def test_a_missing_content_type
    mock.answer(200, body: "bytes")

    assert_equal "application/octet-stream", client.render("x").content_type
  end

  def test_save_writes_the_bytes
    image = client.render("https://qrdx.dev", format: "png")
    Dir.mktmpdir do |dir|
      path = File.join(dir, "qr.png")
      image.save(path)

      assert_equal image.data, File.binread(path)
    end
  end

  def test_barcode_images_by_get_and_post
    image = client.barcodes.render(format: "ean13", data: "4006381333931", type: "png", scale: 3, quiet_zone: 10,
                                   text: false, rotate: 90, fg: "1d4ed8")
    query = mock.last.query

    assert_equal "image/png", image.content_type
    assert_equal({ "format" => "ean13", "data" => "4006381333931", "type" => "png", "fg" => "1d4ed8", "scale" => "3",
                   "quietZone" => "10", "text" => "false", "rotate" => "90" }, query)

    client.barcodes.render(format: "datamatrix", data: "SHIP-0042", rotate: 180, height: 12.5, method: "POST")

    assert_equal "POST", mock.last.verb
    assert_equal({ "format" => "datamatrix", "data" => "SHIP-0042", "height" => 12.5, "rotate" => 180 }, mock.last.json)
  end

  def test_a_saved_barcodes_image
    image = client.barcodes.image("bc_1", type: "pdf")

    assert_equal "application/pdf", image.content_type
    assert_equal({ "type" => "pdf" }, mock.last.query)
  end
end
