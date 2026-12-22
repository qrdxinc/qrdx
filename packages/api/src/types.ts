// Readable names for the API's request and response shapes. Each one points
// into src/generated/openapi.ts, which openapi-typescript writes from
// apps/app/public/openapi.json, so the names follow the document.
import type { components, operations } from "./generated/openapi";

type Schemas = components["schemas"];
type Query<K extends keyof operations> = NonNullable<
  operations[K]["parameters"]["query"]
>;
type Body<K extends keyof operations> = operations[K] extends {
  requestBody?: { content: { "application/json": infer B } };
}
  ? B
  : never;
type Json<
  K extends keyof operations,
  S extends keyof operations[K]["responses"],
> = operations[K]["responses"][S] extends {
  content: { "application/json": infer B };
}
  ? B
  : never;

// Designs

/** A QR design as the API stores it: a code's `style`, a theme. */
export type Style = Schemas["Style"];
/** A colour: a CSS colour string, or a solid, gradient, image or palette object. */
export type ColorConfig = Schemas["ColorConfig"];
export type SolidColor = Schemas["SolidColor"];
export type LinearGradient = Schemas["LinearGradient"];
export type RadialGradient = Schemas["RadialGradient"];
export type AngularGradient = Schemas["AngularGradient"];
export type PalettePaint = Schemas["PalettePaint"];
export type GradientStop = Schemas["GradientStop"];
export type EyeColors = Schemas["EyeColors"];
/** A custom frame, drawn from shapes and labels. */
export type FrameSpec = Schemas["FrameSpec"];

// Codes

/** A dynamic code. */
export type Code = Schemas["Code"];
/** A created code as `codes.createManyMinimal` returns it: no design, scans or update time. */
export type CodeSummary = Schemas["CodeSummary"];
export type CodeStatus = Code["status"];
/** `redirect` (scans go to `destinationUrl`) or `page` (scans open a hosted page). */
export type CodeKind = Code["kind"];
/** The body of `POST /codes` for one code. */
export type CreateCodeInput = Schemas["CodeInput"];
/** The body of `PATCH /codes/{id}`: only the fields to change. */
export type UpdateCodeInput = Schemas["CodeUpdate"];
export type ListCodesParams = Query<"listCodes">;
/** What `DELETE` answers: the id and `deleted: true`. */
export type Deleted = Json<"deleteCode", 200>["data"];

// Scans

export type ScanAnalytics = Schemas["ScanAnalytics"];
/** One scan, in `ScanAnalytics.events` (only with `limit` above 0). */
export type ScanEvent = NonNullable<ScanAnalytics["events"]>[number];
export type ScanRange = NonNullable<Query<"getCodeScans">["range"]>;
export type ScansParams = Query<"getCodeScans">;
/** The workspace's codes that won't work when scanned (`GET /health`). */
export type HealthReport = Schemas["HealthReport"];
/** One issue in `HealthReport.issues`. */
export type HealthIssue = Schemas["HealthIssue"];
export type HealthParams = Query<"getCodeHealth">;

// Path aliases

export type PathAlias = Schemas["PathAlias"];

// Conversions

export type CreateConversionInput = Body<"createConversion">;
export type Conversion = Json<"createConversion", 201>;

// Hooks and webhooks

/** A REST hook: an event subscription. Hooks use snake_case, as the API sends them. */
export type Hook = Schemas["Hook"];
export type HookEvent = Hook["events"][number];
/** What `hooks.create` answers: the hook and its signing `secret`, shown only once. */
export type CreatedHook = Json<"createHook", 201>;
/** The body of a webhook delivery, and of each sample from `hooks.samples`. */
export type WebhookEvent = Schemas["WebhookEvent"];

// Profile and themes

/** The user a key or token acts for. */
export type Profile = Schemas["Profile"];
/** A saved theme: a named `Style`. */
export type Theme = Schemas["Theme"];
/** The workspace Brand Kit pipelines should stay inside. */
export type BrandKit = Schemas["BrandKit"];

// QR images

type QRImageQuery = Query<"getQrImage">;
/** The formats `GET /qr` draws. */
export type QRImageFormat = NonNullable<QRImageQuery["format"]>;

// Barcodes

export type Barcode = Schemas["Barcode"];
export type BarcodeOptions = Schemas["BarcodeOptions"];
/** A barcode symbology, such as `ean13`, `code128` or `datamatrix`. */
export type BarcodeFormat = Query<"getBarcodeImage">["format"];
/** The image types a barcode is drawn in. */
export type BarcodeImageType = NonNullable<Query<"getBarcodeImage">["type"]>;
export type ListBarcodesParams = Query<"listBarcodes">;
export type CreateBarcodeInput = Body<"createBarcode">;
export type UpdateBarcodeInput = Body<"updateBarcode">;
export type BarcodeImageParams = Query<"getSavedBarcodeImage">;
/** The body of `POST /barcode`: what to draw and how. */
export type RenderBarcodeBody = Body<"createBarcodeImage">;

// Community

export type CommunityItem = Schemas["CommunityItem"];
export type CommunityItemDetail = Schemas["CommunityItemDetail"];
export type CommunityItemType = NonNullable<
  Query<"listCommunityItems">["type"]
>;
export type ListCommunityParams = Query<"listCommunityItems">;

// AI art

export type CreateArtInput = Body<"createArt">;
/** What `art.create` answers: the image (`data.imageUrl`, a PNG data URL) and the credits left. */
export type ArtResult = Json<"createArt", 200>;
export type AIArtImage = Schemas["AIArtImage"];
export type AIArtCredits = Schemas["AIArtCredits"];

// Errors

/** The body of an error response. */
export type ErrorBody = Schemas["Error"];

/** The `GET /qr` query, without `data` and with `style` as an object. */
export type QRImageQueryParams = Omit<QRImageQuery, "data" | "style">;
