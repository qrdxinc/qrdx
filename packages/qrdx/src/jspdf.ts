// jspdf is an optional peer dependency, loaded only when a PDF is made.

type JsPDFModule = typeof import("jspdf");

/** The error PDF export throws without jspdf: how to install it. */
const missingJsPDF = (error: unknown) =>
  new Error(
    `PDF export needs the optional "jspdf" package. Install it with \`npm install jspdf\`; a page that loads qrdx without a bundler, or from a webpack 4 build, maps "jspdf" in its import map. (${error})`
  );

// A bundle of an app without jspdf must build, and PDF export must say how
// to get it; with jspdf installed, the bundler bundles it. Each bundler
// leaves an import() it can't resolve to run time only when it sees the
// failure handled where the import() is:
// - webpack 5 reports it as a warning, rather than failing the build, only
//   when the import() sits right inside a try block. An app whose Babel
//   turns async functions into generators (for older browsers) moves an
//   awaited import() out of its try, so the import() has a function of its
//   own that isn't async, where the try stays put.
// - esbuild (and tools built on it, such as Raycast's build) fails the build
//   unless the import() is awaited inside a try or has a .catch() of its
//   own: qrdx 0.0.66 to 0.0.68 returned the bare import() from the try, and
//   every esbuild bundle without jspdf failed (tests/jspdf-import.test.ts).
// - Vite and Rollup resolve an optional peer dependency that isn't
//   installed to a module that throws when it loads.
// The legacy build, for webpack 4, leaves this import() to the browser
// instead (tsup.config.ts).
function importJsPDF(): Promise<JsPDFModule> {
  try {
    return import("jspdf").catch((error: unknown) => {
      throw missingJsPDF(error);
    });
  } catch (error) {
    // A webpack bundle made without jspdf throws here, synchronously.
    return Promise.reject(missingJsPDF(error));
  }
}

/** jspdf's `jsPDF` class, or an error that says how to install jspdf. */
export async function loadJsPDF(): Promise<JsPDFModule["jsPDF"]> {
  return (await importJsPDF()).jsPDF;
}
