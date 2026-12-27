# frozen_string_literal: true

module QrdxTest
  # One call per operation of the document, as a user would make it, and what it returns.
  CALLS = {
    "getQrImage" => [Qrdx::Image, ->(c) { c.render("https://qrdx.dev") }],
    "listCommunityItems" => [Qrdx::Page, ->(c) { c.community.list(type: "frame", q: "wifi", limit: 10) }],
    "getCommunityItem" => [Qrdx::CommunityItemDetail, ->(c) { c.community.get("theme:bistro-ink") }],
    "listCodes" => [Qrdx::Page, ->(c) { c.codes.list(status: "active", q: "menu", limit: 20, offset: 0) }],
    "createCodes" => [
      Qrdx::Code,
      ->(c) { c.codes.create(destination_url: "https://example.com/menu", title: "Spring menu") }
    ],
    "getCode" => [Qrdx::Code, ->(c) { c.codes.get("cm5code0spring0menu00001") }],
    "updateCode" => [Qrdx::Code, ->(c) { c.codes.update("cm5code0spring0menu00001", title: "Summer menu") }],
    "deleteCode" => [Qrdx::Deleted, ->(c) { c.codes.delete("cm5code0spring0menu00001") }],
    "getCodeScans" => [Qrdx::ScanAnalytics, ->(c) { c.codes.scans("cm5code0spring0menu00001", range: "30d") }],
    "getCodeHealth" => [Qrdx::HealthReport, ->(c) { c.codes.health(severity: "critical") }],
    "listCodeAliases" => [Array, ->(c) { c.aliases.list("cm5code0spring0menu00001") }],
    "addCodeAlias" => [Qrdx::PathAlias, ->(c) { c.aliases.add("cm5code0spring0menu00001", path: "/r/menu") }],
    "deleteCodeAlias" => [Qrdx::Deleted, ->(c) { c.aliases.delete("cm5code0spring0menu00001", "pa_1") }],
    "createConversion" => [
      Qrdx::Conversion,
      lambda do |c|
        c.conversions.create(sid: "s_0123456789abcdef", name: "purchase", value: "19.99", currency: "EUR",
                             id: "order-1042")
      end
    ],
    "listHooks" => [Array, ->(c) { c.hooks.list }],
    "createHook" => [
      Qrdx::CreatedHook,
      ->(c) { c.hooks.create(target_url: "https://example.com/hooks/qrdx", events: ["scan.created"]) }
    ],
    "getHook" => [Qrdx::Hook, ->(c) { c.hooks.get("hook_1") }],
    "deleteHook" => [NilClass, ->(c) { c.hooks.delete("hook_1") }],
    "getHookSamples" => [Array, ->(c) { c.hooks.samples("scan.created") }],
    "getTriggerSamples" => [Array, ->(c) { c.hooks.trigger_samples("new_scan") }],
    "subscribeTrigger" => [
      Qrdx::CreatedHook,
      ->(c) { c.hooks.subscribe_trigger("new_scan", target_url: "https://example.com/hooks/qrdx") }
    ],
    "unsubscribeTrigger" => [NilClass, ->(c) { c.hooks.unsubscribe_trigger("new_scan", "hook_1") }],
    "runAction" => [
      Hash,
      ->(c) { c.actions.run("create_dynamic_code", { "destinationUrl" => "https://example.com/menu", "title" => "Spring menu" }) }
    ],
    "getProfile" => [Qrdx::Profile, lambda(&:me)],
    "listThemes" => [Array, ->(c) { c.themes.list }],
    "getTheme" => [Qrdx::Theme, ->(c) { c.themes.get("th_1") }],
    "getBrandKit" => [Qrdx::BrandKit, ->(c) { c.themes.brand_kit }],
    "getBarcodeImage" => [Qrdx::Image, ->(c) { c.barcodes.render(format: "ean13", data: "4006381333931") }],
    "createBarcodeImage" => [
      Qrdx::Image,
      ->(c) { c.barcodes.render(format: "code128", data: "SHIP-0042", type: "png", method: :post) }
    ],
    "listBarcodes" => [Qrdx::Page, ->(c) { c.barcodes.list(status: "active", format: "ean13", limit: 10) }],
    "createBarcode" => [
      Qrdx::Barcode,
      ->(c) { c.barcodes.create(format: "ean13", value: "4006381333931", title: "Shelf label") }
    ],
    "getBarcode" => [Qrdx::Barcode, ->(c) { c.barcodes.get("bc_1") }],
    "updateBarcode" => [Qrdx::Barcode, ->(c) { c.barcodes.update("bc_1", title: "Shelf label, aisle 4") }],
    "deleteBarcode" => [Qrdx::Deleted, ->(c) { c.barcodes.delete("bc_1") }],
    "getSavedBarcodeImage" => [Qrdx::Image, ->(c) { c.barcodes.image("bc_1", type: "png", scale: 4) }],
    "createArt" => [
      Qrdx::ArtResult,
      ->(c) { c.art.create(text: "https://qrdx.dev", prompt: "a lighthouse at dusk, oil painting") }
    ]
  }.freeze
end
