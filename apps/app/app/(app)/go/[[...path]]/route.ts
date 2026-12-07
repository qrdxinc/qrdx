import type { NextRequest } from "next/server";
import { goDocsUrl, goImportPage, goPackagePath } from "@/lib/go-import";

// qrdx.dev/go, the Go module's import path (lib/go-import.ts): the go
// command (?go-get=1) gets the page that says where the code is; anyone
// else is sent to the module's docs.

const CACHE = "public, max-age=3600, s-maxage=86400";

export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/go/[[...path]]">,
) {
  const subpath = goPackagePath((await params).path);
  if (subpath === null) {
    return new Response("Not found", { status: 404 });
  }
  if (request.nextUrl.searchParams.get("go-get") === "1") {
    return new Response(goImportPage(subpath), {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": CACHE,
      },
    });
  }
  return new Response(null, {
    status: 307,
    headers: { Location: goDocsUrl(subpath), "Cache-Control": CACHE },
  });
}
