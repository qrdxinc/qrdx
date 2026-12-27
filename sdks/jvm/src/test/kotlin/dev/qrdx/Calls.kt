package dev.qrdx

import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/** One call per operationId in openapi.json, the Kotlin way. */
object Calls {
    val operations: Map<String, (QrdxClient) -> Any?> =
        linkedMapOf(
            "getQrImage" to { it.render("https://qrdx.dev") },
            "listCommunityItems" to { it.community.list() },
            "getCommunityItem" to { it.community.get("frame:wifi-card") },
            "listCodes" to { it.codes.list() },
            "createCodes" to { it.codes.create(CodeInput("https://example.com/menu")) },
            "getCode" to { it.codes.get("cm5abc123") },
            "updateCode" to { it.codes.update("cm5abc123", CodeUpdate { destinationUrl("https://example.com/new") }) },
            "deleteCode" to { it.codes.delete("cm5abc123") },
            "getCodeScans" to { it.codes.scans("cm5abc123") },
            "getCodeHealth" to { it.codes.health() },
            "listCodeAliases" to { it.aliases.list("cm5abc123") },
            "addCodeAlias" to { it.aliases.add("cm5abc123", "/r/abc") },
            "deleteCodeAlias" to { it.aliases.delete("cm5abc123", "cm5alias1") },
            "createConversion" to
                {
                    it.conversions.create(
                        ConversionParams(sid = "sid_123", name = "purchase", value = "19.99", currency = "EUR"),
                    )
                },
            "listHooks" to { it.hooks.list() },
            "createHook" to { it.hooks.create("https://example.com/hooks/qrdx", HookEvent.SCAN_CREATED) },
            "getHook" to { it.hooks.get("hook_1") },
            "deleteHook" to { it.hooks.delete("hook_1") },
            "getHookSamples" to { it.hooks.samples(HookEvent.SCAN_CREATED) },
            "getTriggerSamples" to { it.hooks.triggerSamples("new_scan") },
            "subscribeTrigger" to { it.hooks.subscribeTrigger("new_scan", "https://example.com/hooks/qrdx") },
            "unsubscribeTrigger" to { it.hooks.unsubscribeTrigger("new_scan", "hook_1") },
            "runAction" to {
                it.actions.run(
                    "create_dynamic_code",
                    buildJsonObject {
                        put("destinationUrl", "https://example.com/menu")
                        put("title", "Spring menu")
                    },
                )
            },
            "getProfile" to { it.me() },
            "listThemes" to { it.themes.list() },
            "getTheme" to { it.themes.get("theme_1") },
            "getBrandKit" to { it.themes.brandKit() },
            "getBarcodeImage" to { it.barcodes.render(BarcodeRenderParams(BarcodeFormat.EAN13, "4006381333931")) },
            "createBarcodeImage" to { it.barcodes.renderPost(BarcodeRenderParams(BarcodeFormat.CODE128, "QRDX-2026")) },
            "listBarcodes" to { it.barcodes.list() },
            "createBarcode" to { it.barcodes.create(BarcodeInput(BarcodeFormat.EAN13, "4006381333931")) },
            "getBarcode" to { it.barcodes.get("cm5barcode1") },
            "updateBarcode" to { it.barcodes.update("cm5barcode1", BarcodeUpdate { title("Shelf label") }) },
            "deleteBarcode" to { it.barcodes.delete("cm5barcode1") },
            "getSavedBarcodeImage" to { it.barcodes.image("cm5barcode1") },
            "createArt" to { it.art.create(ArtParams(text = "https://qrdx.dev", prompt = "a lighthouse at dusk")) },
        )
}
