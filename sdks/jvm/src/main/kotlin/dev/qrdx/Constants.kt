package dev.qrdx

// Today's values of the API's fixed lists. Fields and parameters take and
// return plain strings, so a value the API adds later works before these
// constants name it.

/** A code's `status`. */
public object CodeStatus {
    public const val ACTIVE: String = "active"
    public const val ARCHIVED: String = "archived"
    public const val DISABLED: String = "disabled"

    /** For `codes().list(…)` only: active and archived codes. */
    public const val ALL: String = "all"
}

/** A code's `kind`. */
public object CodeKind {
    /** Scans go to the code's destination URL. */
    public const val REDIRECT: String = "redirect"

    /** Scans open a hosted page. */
    public const val PAGE: String = "page"
}

/** Webhook event names. */
public object HookEvent {
    public const val SCAN_CREATED: String = "scan.created"
    public const val SCAN_MILESTONE: String = "scan.milestone"
    public const val CODE_CREATED: String = "code.created"
    public const val CODE_UPDATED: String = "code.updated"
    public const val FORM_SUBMITTED: String = "form.submitted"
}

/** Ranges for `codes().scans(…)`. */
public object ScanRange {
    public const val DAYS_7: String = "7d"
    public const val DAYS_30: String = "30d"
    public const val DAYS_90: String = "90d"
    public const val DAYS_365: String = "365d"
    public const val DAYS_1095: String = "1095d"

    /** Pro and Business: from the code's first scan. */
    public const val ALL: String = "all"
}

/** Image formats for `render(…)` (`GET /qr`). */
public object ImageFormat {
    public const val SVG: String = "svg"
    public const val PNG: String = "png"
    public const val WEBP: String = "webp"
    public const val BMP: String = "bmp"
    public const val ICO: String = "ico"
    public const val GIF: String = "gif"
    public const val TIFF: String = "tiff"
    public const val TIFF_CMYK: String = "tiff-cmyk"
    public const val EPS: String = "eps"
}

/** File types for barcode images (`barcodes().render(…)`, `barcodes().image(…)`). */
public object BarcodeImageType {
    public const val PNG: String = "png"
    public const val JPG: String = "jpg"
    public const val WEBP: String = "webp"
    public const val AVIF: String = "avif"
    public const val BMP: String = "bmp"
    public const val SVG: String = "svg"
    public const val PDF: String = "pdf"
    public const val EPS: String = "eps"
}

/** Barcode symbologies. */
public object BarcodeFormat {
    public const val EAN13: String = "ean13"
    public const val EAN8: String = "ean8"
    public const val UPCA: String = "upca"
    public const val UPCE: String = "upce"
    public const val ISBN: String = "isbn"
    public const val ISSN: String = "issn"
    public const val ISMN: String = "ismn"
    public const val CODE128: String = "code128"
    public const val CODE39: String = "code39"
    public const val CODE93: String = "code93"
    public const val CODABAR: String = "codabar"
    public const val ITF14: String = "itf14"
    public const val GS1_128: String = "gs1-128"
    public const val GS1_DATABAR: String = "gs1-databar"
    public const val GS1_DATABAR_EXPANDED: String = "gs1-databar-expanded"
    public const val INTELLIGENT_MAIL: String = "intelligent-mail"
    public const val DATAMATRIX: String = "datamatrix"
    public const val PDF417: String = "pdf417"
    public const val AZTEC: String = "aztec"
    public const val MICROQR: String = "microqr"
    public const val RMQR: String = "rmqr"
    public const val MAXICODE: String = "maxicode"
    public const val DOTCODE: String = "dotcode"
}

/** Community item types. */
public object CommunityItemType {
    public const val FRAME: String = "frame"
    public const val THEME: String = "theme"
    public const val COLLECTION: String = "collection"
    public const val PAGE_TEMPLATE: String = "page-template"
    public const val KIT: String = "kit"
}
