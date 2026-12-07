import { CANONICAL_HOST, GITHUB_REPO_URL } from "@repo/config";

// The Go module's import path, qrdx.dev/go (sdks/go). `go get` asks
// https://qrdx.dev/go?go-get=1 (and the same for each package under it)
// where the code is, and reads the go-import meta tag: the repository, and
// the folder the module lives in, which the go command reads since Go 1.25
// (`go help importpath`). Its release tags are then sdks/go/vX.Y.Z. People
// opening the address get the module's docs on pkg.go.dev instead.

export const GO_MODULE = `${CANONICAL_HOST}/go`;
const GO_MODULE_DIR = "sdks/go";
const SOURCE_TREE = `${GITHUB_REPO_URL}/tree/main/${GO_MODULE_DIR}`;
const SOURCE_FILE = `${GITHUB_REPO_URL}/blob/main/${GO_MODULE_DIR}`;

/** A Go import path element: letters, digits and -._~, not starting with a dot. */
const ELEMENT = /^[A-Za-z0-9_~-][A-Za-z0-9._~-]*$/;
const MAX_DEPTH = 16;

/**
 * The package path below /go ("" for the module, "/webhook" for a
 * package), or null when the segments can't be a Go package's.
 */
export function goPackagePath(segments: readonly string[] = []): string | null {
  if (
    segments.length > MAX_DEPTH ||
    !segments.every((segment) => ELEMENT.test(segment))
  ) {
    return null;
  }
  return segments.map((segment) => `/${segment}`).join("");
}

/** The page the go command reads for qrdx.dev/go<subpath>. */
export function goImportPage(subpath: string): string {
  const docs = goDocsUrl(subpath);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="go-import" content="${GO_MODULE} git ${GITHUB_REPO_URL} ${GO_MODULE_DIR}">
<meta name="go-source" content="${GO_MODULE} ${SOURCE_TREE} ${SOURCE_TREE}{/dir} ${SOURCE_FILE}{/dir}/{file}#L{line}">
<meta name="robots" content="noindex">
<title>${GO_MODULE}${subpath}</title>
</head>
<body>
<p><code>go get ${GO_MODULE}</code>: the QRdx API client for Go. Its docs are on <a href="${docs}">pkg.go.dev</a>.</p>
</body>
</html>
`;
}

/** The pkg.go.dev page of qrdx.dev/go<subpath>. */
export function goDocsUrl(subpath: string): string {
  return `https://pkg.go.dev/${GO_MODULE}${subpath}`;
}
