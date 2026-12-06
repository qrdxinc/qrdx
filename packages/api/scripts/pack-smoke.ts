// The package as npm ships it: `npm pack` of the built package, publint and
// are-the-types-wrong on the tarball, then a scratch project that installs
// it and calls the API from ESM and from CommonJS, against the mock API
// (tests/mock) served on localhost. Build first (`bun run build`).
//
//   bun run --filter @qrdx/api smoke
import { execFile } from "node:child_process";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { publint } from "publint";
import { formatMessage } from "publint/utils";
import { createMockApi, FAKE_KEY } from "../tests/mock/mock-api.ts";

const run = promisify(execFile);
const root = join(import.meta.dirname, "..");
const scratch = mkdtempSync(join(tmpdir(), "qrdx-api-smoke-"));
const mock = createMockApi();

const server = createServer(async (request, response) => {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  const headers = new Headers();
  for (const [key, value] of Object.entries(request.headers)) {
    if (typeof value === "string") headers.set(key, value);
  }
  try {
    const answer = await mock.handle({
      method: request.method ?? "GET",
      url: `http://${request.headers.host}${request.url}`,
      headers,
      body:
        chunks.length > 0 ? Buffer.concat(chunks).toString("utf8") : undefined,
    });
    response.writeHead(answer.status, answer.headers);
    response.end(answer.body);
  } catch (error) {
    response.destroy(error as Error);
  }
});

const ESM = `import { Qrdx, NotFoundError } from "@qrdx/api";
import { signWebhook, verifyWebhook } from "@qrdx/api/webhooks";

const qrdx = new Qrdx();
const svg = await qrdx.render("https://qrdx.dev", { style: { fgColor: "#155dfc" } });
console.log("render():", svg.contentType, svg.data.byteLength, "bytes:", svg.text().slice(0, 40) + "…");
const png = await qrdx.render("https://qrdx.dev", { format: "png", size: 256 });
console.log("render({ format: 'png' }):", png.contentType, png.data.byteLength, "bytes");
const code = await qrdx.codes.create({ destinationUrl: "https://example.com/menu" });
console.log("codes.create():", code.id, code.shortLink);
const header = await signWebhook('{"id":"evt_1"}', "whsec_smoke");
console.log("verifyWebhook():", await verifyWebhook('{"id":"evt_1"}', header, "whsec_smoke"));
console.log("NotFoundError is exported:", typeof NotFoundError === "function");
`;

const CJS = `const { Qrdx } = require("@qrdx/api");
const { constructEvent } = require("@qrdx/api/webhooks");

(async () => {
  const qrdx = new Qrdx();
  const svg = await qrdx.render("https://qrdx.dev");
  console.log("require() render():", svg.contentType, svg.text().slice(0, 40) + "…");
  const page = await qrdx.codes.list({ limit: 10 });
  console.log("require() codes.list():", page.data.length, "of", page.total);
  console.log("require() constructEvent is a function:", typeof constructEvent === "function");
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
`;

try {
  // npm pack, publint and are-the-types-wrong
  await run("npm", ["pack", "--pack-destination", scratch, "--silent"], {
    cwd: root,
  });
  const tarballName = readdirSync(scratch).find((file) =>
    file.endsWith(".tgz")
  );
  if (!tarballName) throw new Error("npm pack wrote no tarball");
  const tarball = join(scratch, tarballName);
  const files = (await run("tar", ["-tzf", tarball])).stdout.trim().split("\n");
  console.log(
    `Packed ${tarballName}: ${files.length} files\n  ${files.join("\n  ")}\n`
  );

  const data = readFileSync(tarball);
  const { messages, pkg } = await publint({
    pack: {
      tarball: data.buffer.slice(
        data.byteOffset,
        data.byteOffset + data.byteLength
      ),
    },
  });
  for (const message of messages) {
    console.log(`publint ${message.type}: ${formatMessage(message, pkg)}`);
  }
  if (messages.length > 0) throw new Error("publint found problems");
  console.log("publint: no problems");

  const attw = await run(
    join(root, "node_modules", ".bin", "attw"),
    [tarball, "--format", "table-flipped"],
    { cwd: root }
  ).catch((error) => error);
  console.log(attw.stdout.trim());
  if (attw.code) throw new Error("are-the-types-wrong found problems");

  // A scratch project that installs the tarball
  const project = join(scratch, "project");
  await run("mkdir", ["-p", project]);
  writeFileSync(
    join(project, "package.json"),
    '{ "name": "smoke", "private": true }\n'
  );
  await run(
    "npm",
    ["install", tarball, "--no-audit", "--no-fund", "--silent"],
    { cwd: project }
  );
  const installed = readdirSync(join(project, "node_modules")).filter(
    (name) => !name.startsWith(".")
  );
  console.log(`\nInstalled: ${installed.join(", ")} (no dependencies)`);
  if (installed.join() !== "@qrdx")
    throw new Error(`Unexpected packages: ${installed}`);
  writeFileSync(join(project, "esm.mjs"), ESM);
  writeFileSync(join(project, "cjs.cjs"), CJS);

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  const env = {
    ...process.env,
    QRDX_BASE_URL: `http://127.0.0.1:${port}/v1`,
    QRDX_API_KEY: FAKE_KEY,
  };
  const runtimes: [string, string, string[]][] = [
    [`node ${process.version}`, process.execPath, []],
  ];
  const bun = await run("bun", ["--version"]).catch(() => null);
  if (bun) runtimes.push([`bun ${bun.stdout.trim()}`, "bun", []]);
  else console.log("\nbun isn't installed: skipped");
  // Deno, where it's installed: only localhost, and only the two variables
  const deno = await run("deno", ["--version"]).catch(() => null);
  if (deno) {
    runtimes.push([
      deno.stdout.split("\n")[0] ?? "deno",
      "deno",
      [
        "run",
        "--allow-net=127.0.0.1",
        "--allow-read",
        "--allow-env=QRDX_API_KEY,QRDX_BASE_URL",
      ],
    ]);
  } else {
    console.log("deno isn't installed: skipped");
  }
  for (const [name, command, flags] of runtimes) {
    for (const script of ["esm.mjs", "cjs.cjs"]) {
      const { stdout } = await run(command, [...flags, script], {
        cwd: project,
        env,
      });
      console.log(`\n${name} ${script}\n${stdout.trim()}`);
    }
  }
  if (mock.problems.length > 0) {
    throw new Error(`The mock refused requests:\n${mock.problems.join("\n")}`);
  }
  console.log(
    `\nThe mock answered ${mock.calls.length} requests, all valid against openapi.json`
  );
} finally {
  server.close();
  rmSync(scratch, { recursive: true, force: true });
}
