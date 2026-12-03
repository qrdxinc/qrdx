// The document sandbox: the part of the add-on that edits the document.
// Adobe Express runs it (manifest `documentSandbox`) next to the panel and
// provides add-on-sdk-document-sandbox and express-document-sdk at runtime;
// scripts/build.mjs leaves them out of the bundle.
// https://developer.adobe.com/express/add-ons/docs/references/document-sandbox/communication/

// biome-ignore lint/correctness/noUndeclaredDependencies: Adobe Express provides it at runtime
import addOnSandboxSdk from "add-on-sdk-document-sandbox";
import { sandboxApi } from "./api";

addOnSandboxSdk.instance.runtime.exposeApi(sandboxApi);
