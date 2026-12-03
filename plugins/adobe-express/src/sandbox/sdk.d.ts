// The modules Adobe Express provides the document sandbox at runtime, typed
// from @adobe/ccweb-add-on-sdk-types through the paths its package exports
// (its own add-on-sandbox-sdk.d.ts reaches for paths the package doesn't
// export, which "bundler" module resolution refuses).

declare module "add-on-sdk-document-sandbox" {
  export * from "@adobe/ccweb-add-on-sdk-types/add-on-sdk-document-sandbox";
  export { default } from "@adobe/ccweb-add-on-sdk-types/add-on-sdk-document-sandbox";
}

declare module "express-document-sdk" {
  export * from "@adobe/ccweb-add-on-sdk-types/express-document-sdk";
  export { default } from "@adobe/ccweb-add-on-sdk-types/express-document-sdk";
}
