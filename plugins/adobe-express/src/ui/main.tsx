// The panel's entry point inside Adobe Express: waits for the add-on SDK,
// connects to the document sandbox and renders the panel.

import addOnUISdk from "https://new.express.adobe.com/static/add-on-sdk/sdk.js";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app";
import { PanelBoundary } from "./boundary";
import { adobeHost } from "./host";
import "./styles.css";

async function start() {
  const container = document.getElementById("root");
  if (!container) throw new Error("The panel's page has no #root element.");
  try {
    await addOnUISdk.ready;
    const host = await adobeHost(addOnUISdk);
    createRoot(container).render(
      <StrictMode>
        <PanelBoundary storage={host.storage}>
          <App host={host} />
        </PanelBoundary>
      </StrictMode>
    );
  } catch (error) {
    console.error("[QRdx] The add-on couldn't start", error);
    container.textContent = `QRdx couldn't start: ${
      error instanceof Error ? error.message : String(error)
    }. Close the add-on and open it again.`;
    container.setAttribute("role", "alert");
    container.className = "startup-error";
  }
}

start();
