# apps/app

The Next.js app behind [qrdx.dev](https://qrdx.dev): the playground, the signed-in dashboard, the API and the public app pages (`/ai`, `/mcp`, `/scan`, the community and the legal pages). qrdx.dev's marketing pages (the home page, pricing, the blog and the rest) come from a separate site that isn't in this repository; this app serves them at the same URLs when `SITE_ORIGIN` is set, and without it `/` opens the playground and their URLs redirect to qrdx.dev. The docs are their own app, [`apps/docs`](../docs/README.md), which this one serves at the same URLs when `DOCS_ZONE_URL` is set (without it, the docs' URLs redirect to qrdx.dev). It's licensed under AGPL-3.0-or-later, like the rest of the repository outside the MIT folders ([LICENSING.md](../../LICENSING.md)).

| Path | What's there |
| --- | --- |
| `app/(app)/playground` | The editor at [qrdx.dev/playground](https://qrdx.dev/playground) |
| `app/[lang]/(home)`, `app/(app)/(home)` | The public app pages: `/ai`, `/mcp` and `/scan` (translated), the community, the legal pages, `/report-abuse` and `/affiliates` |
| `content` | The legal pages and changelog (Fumadocs MDX) |
| `app/(app)/dashboard`, `app/(app)/settings` | The signed-in app: codes, pages, analytics, workspaces |
| `app/api` | API routes, served as `api.qrdx.dev/v1` and `mcp.qrdx.dev/mcp` |
| `app/q`, `app/(app)/p` | Dynamic code redirects and hosted pages |

## Run it locally

The app imports the engine from `packages/qrdx/dist`, so build that first. From the repository root:

```bash
bun install
bun run --filter qrdx build:inplace
bun run --filter app dev            # http://localhost:3000
```

It needs `apps/app/.env.local` with at least `NEXT_PUBLIC_APP_URL`, `DATABASE_URL` and `BETTER_AUTH_SECRET`. [CONTRIBUTING.md](../../CONTRIBUTING.md) walks through the setup, the checks to run and how to open a pull request. To run your own instance, follow the [self-hosting guide](https://qrdx.dev/docs/self-hosting).

## Checks

Run these in `apps/app`:

```bash
bun x tsc --noEmit        # typecheck (run `bun x next typegen` first on a fresh clone)
bun x vitest run          # unit and integration tests, no database or network
bun run test:node         # node:test suites next to the code
```
