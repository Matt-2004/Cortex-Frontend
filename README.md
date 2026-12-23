# Cortex frontend

[![CI](https://github.com/Matt-2004/Cortex-Frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/Matt-2004/Cortex-Frontend/actions/workflows/ci.yml)

Cortex is an AI assistant a business embeds on its website. It answers
visitors' questions (shipping, returns…) from the business's own documents,
cites the source of every answer, and recommends products from its catalog.

This repo is the Next.js frontend: the marketing site, the auth pages and the
signed-in console.

## Stack

Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS
v4, next-auth 4 (Google), zod, lucide-react.

## Run locally

Requires Node 24.

```bash
npm install
cp .env.local.example .env.local   # then fill in the values
npm run dev                        # http://localhost:3000
```

| Variable                                                    | Used for                            |
| ----------------------------------------------------------- | ----------------------------------- |
| `CORTEX_BACKEND_URL`                                        | Cortex API (auth, organizations, catalog) |
| `CORTEX_AI_URL`, `CORTEX_AI_API_KEY`, `CORTEX_AI_TENANT_ID` | Cortex AI service (knowledge, chat) |
| `AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`   | Google sign-in                      |

All of these are server-only. The browser talks to this app's `/api/*` route
handlers, which call the backend; it never calls the backend directly or holds
tokens (the session lives in HttpOnly cookies).

## Product catalog

Open **Workspace → Product catalog** at [`/console/catalog`](http://localhost:3000/console/catalog).
The selected organization shares its catalog with all active members. Owners
and admins can connect one store, edit mappings, run imports and check live
prices and inventory. The console uses the Cortex API for every merchant
request. The API owns the credentials, sync schedule and access checks.

### Try it with the development store

1. Use the backend's `feat/product-catalog-integration` branch. Follow
   `CATALOG_INTEGRATION.md` there to start the local database, API and merchant
   simulator. Apply the migration to a **local** database. The API needs
   `Catalog__EnableDevelopmentSimulator=true` in Development for this test.
2. Set `CORTEX_BACKEND_URL` to the local Cortex API (default
   `http://localhost:5203`). Run `npm run dev` and sign in as an owner or admin.
3. In **Product catalog**, choose **Load JSON** and select
   `test/Cortex.MerchantSimulator/integration.example.json` from the backend.
   The browser reads the file locally. Check the destination before testing.
4. Choose **Test connection**, **Map fields**, **Preview products**, then
   **Connect catalog**. The example requests one product per page, so the
   preview shows one item and the completed import contains two.
5. Search for `Running Shoes`. Under **Filters**, try attributes `color` =
   `red` and `size` = `42`. Change the simulated product price from 120 to
   95 and stock from 8 to 3 in the simulator's `appsettings.Development.json`.
   Open the product and choose **Check live** to compare both prices. Use
   **Sync now** to update the stored copy, then restore the simulator data.

### Connect a real store

Use an HTTPS product API or JSON feed. Enter only the store origin in **Base
URL** and a relative collection path in **Products path**. Use a read-only
key or bearer token. Never put credentials in the URL or query parameters.
When editing, leave the secret blank to keep it for the same origin, method
and header. Testing and previewing require re-entry. The saved credential is
never returned to the browser.

Test the connection for a masked sample and suggested mappings. Map fields
relative to a product or variant. Leave **Products array** empty for a root
array. Set **Product detail path** (for example `/products/{id}`) for live
checks, and **Search parameter** (for example `q`) for direct store searches.
Either feature can be used independently. A feed with neither still supports
scheduled imports and stored search.

Select up to five stored products or variants and choose **Verify live**.
Live results show the verification time. A stale result is unverified, an
unavailable offer has no price, and unknown stock is never shown as in stock.
**Pause connection** preserves stored products. **Disconnect store** asks for
confirmation before removing the integration, credentials, imported catalog
and history from Cortex.

## Scripts

| Command                       | What it does                             |
| ----------------------------- | ---------------------------------------- |
| `npm run dev`                 | Dev server on port 3000                  |
| `npm run build` / `npm start` | Production build and server              |
| `npm run typecheck`           | TypeScript, no output                    |
| `npm run lint`                | ESLint over the repo                     |
| `npm run test:catalog`        | Run the catalog tests without a live API |
| `npm run check`               | Type-check, lint, test catalog and build |

## Project layout

```
src/app/
  page.tsx            marketing landing (/)
  auth/               sign in, register, verify email, reset password
  console/            signed-in area including catalog, organizations, knowledge and chat
  api/                route handlers that forward to the backend
  features/<name>/    api/ hooks/ server/ types/ ui/ utils/ per feature
  shared/             API client, errors, shared types
```

## Continuous integration

`.github/workflows/ci.yml` runs on every push to any branch and on every pull
request into `main`. It installs from the lockfile, type-checks, lints, runs
the catalog tests and builds the app without any secrets.

To stop broken code reaching `main`, a repo admin should turn on branch
protection: **Settings → Branches → Add rule for `main` → Require status
checks to pass**, and pick **Type-check, lint, build**.

Run `npm run check` before pushing to catch the same failures locally.

`jest.catalog.config.mjs` runs only the catalog suite. Older test files
outside this feature are still excluded from CI.
