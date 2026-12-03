// The panel's SDK, which Adobe Express serves from this URL (the panel
// imports it from there; scripts/build.mjs leaves it out of the bundle),
// typed from @adobe/ccweb-add-on-sdk-types through the path its package
// exports.
// https://developer.adobe.com/express/add-ons/docs/references/addonsdk/

declare module "https://new.express.adobe.com/static/add-on-sdk/sdk.js" {
  export * from "@adobe/ccweb-add-on-sdk-types/iframe-ui";
  export { default } from "@adobe/ccweb-add-on-sdk-types/iframe-ui";
}
