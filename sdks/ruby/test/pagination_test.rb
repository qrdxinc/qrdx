# frozen_string_literal: true

require_relative "test_helper"

# Lists: each walks every page through an Enumerator, fetching a page only when it's needed.
class PaginationTest < Minitest::Test
  include QrdxTest

  def code(index)
    example = MockAPI.resolve(MockAPI.operation("getCode").spec.dig("responses", "200"))
                     .dig("content", "application/json", "examples").values.first.dig("value", "data")
    example.merge("id" => "cm#{index}", "slug" => "s#{index}")
  end

  # Queues pages of +sizes+ codes out of +total+.
  def pages(*sizes, total: sizes.sum)
    offset = 0
    sizes.each do |size|
      data = Array.new(size) { |index| code(offset + index) }
      mock.answer(200, json: { "data" => data, "pagination" => { "total" => total, "limit" => 3, "offset" => offset } })
      offset += size
    end
  end

  def test_each_walks_every_page
    pages(3, 3, 1)
    ids = client.codes.each(q: "menu", page_size: 3).map(&:id)

    assert_equal (0...7).map { |index| "cm#{index}" }, ids
    assert_equal([%w[0 3], %w[3 3], %w[6 3]], mock.calls.map { |call| call.query.values_at("offset", "limit") })
    assert(mock.calls.all? { |call| call.query["q"] == "menu" })
  end

  def test_each_with_a_block
    pages(2, 1)
    seen = []
    result = client.codes.each(page_size: 3) { |item| seen << item.id }

    assert_nil result
    assert_equal %w[cm0 cm1 cm2], seen
  end

  def test_nothing_is_fetched_before_iterating
    enumerator = client.codes.each

    assert_kind_of Enumerator, enumerator
    assert_empty mock.calls
  end

  def test_lazy_fetches_only_the_pages_it_needs
    pages(3, 3, 3, total: 9)
    first = client.codes.each(page_size: 3).lazy.map(&:id).first(4)

    assert_equal %w[cm0 cm1 cm2 cm3], first
    assert_equal 2, mock.calls.size
  end

  def test_external_iteration
    pages(1, 1)
    enumerator = client.codes.each(page_size: 1)

    assert_equal "cm0", enumerator.next.id
    assert_equal "cm1", enumerator.next.id
    assert_raises(StopIteration) { enumerator.next }
  end

  def test_an_empty_page_ends_the_walk
    pages(2, 0, total: 10)

    assert_equal 2, client.codes.each(page_size: 3).count
    assert_equal 2, mock.calls.size
  end

  def test_an_empty_list
    pages(0, total: 0)

    assert_empty client.codes.each.to_a
  end

  def test_a_page
    pages(2, total: 5)
    page = client.codes.list(limit: 2)

    assert_equal 2, page.size
    assert_predicate page, :more?
    assert_equal %w[cm0 cm1], page.map(&:id)
    assert_equal "#<Qrdx::Page 2 of 5, offset 0>", page.inspect
    assert_predicate page, :frozen?
  end

  def test_barcodes_and_community_walk_their_pages
    client.barcodes.each(format: "ean13", page_size: 10).to_a
    client.community.each(type: "theme", tag: "menu").to_a

    assert_equal %w[listBarcodes listCommunityItems], mock.operation_ids.uniq
    assert_equal "ean13", mock.calls.first.query["format"]
    assert_equal({ "type" => "theme", "tag" => "menu", "limit" => "50", "offset" => "0" }, mock.calls.last.query)
  end

  def test_each_scan_event_follows_next_before
    scans = MockAPI.resolve(MockAPI.operation("getCodeScans").spec.dig("responses", "200"))
                   .dig("content", "application/json", "examples").values.first.dig("value", "data")
    event = { "scannedAt" => "2026-12-01T10:00:00.000Z", "country" => "DE", "region" => nil, "city" => nil,
              "latitude" => nil, "longitude" => nil, "locationAccuracyM" => nil, "locationSource" => nil,
              "deviceType" => "mobile", "os" => "iOS", "browser" => "Safari", "referer" => nil, "source" => "qr" }
    mock.answer(200,
                json: { "data" => scans.merge("events" => [event, event], "nextBefore" => "2026-12-01T09:00:00.000Z") })
    mock.answer(200, json: { "data" => scans.merge("events" => [event], "nextBefore" => nil) })
    events = client.codes.each_scan_event("cm1", range: "7d", page_size: 2).to_a

    assert_equal 3, events.size
    assert_equal "iOS", events.first.os
    assert_equal([nil, "2026-12-01T09:00:00.000Z"], mock.calls.map { |call| call.query["before"] })
    assert(mock.calls.all? { |call| call.query["limit"] == "2" && call.query["range"] == "7d" })
  end
end
