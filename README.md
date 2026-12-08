# Payload example

A very small, unbranded Payload CMS site: Next.js 16 and Payload 3 on Postgres, in a pnpm +
Turborepo monorepo. It has a **shared Payload package** (`@repo/payload`) built in as a
workspace package. The name "Example", the logo and
the theme are placeholders to replace.

| Path | What it is |
|---|---|
| `apps/web` (`@repo/web`) | The site, the Payload admin at `/admin` and its API |
| `packages/payload` (`@repo/payload`) | The shared Payload package: hardening, draft preview, page-tree paths, cache clearing, authorship, admin theme and components |
| `packages/typescript-config` | Shared tsconfigs |
| `packages/test-config` | Vitest presets for the packages |

## Getting started

Needs Node 24, pnpm 11.10.0 and Docker.

```bash
pnpm install
docker compose up -d                       # Postgres 17 on host port 5434
cp apps/web/.env.example apps/web/.env     # then set PAYLOAD_SECRET: openssl rand -hex 32
pnpm payload migrate                       # create the schema
pnpm seed                                  # pages, a sharing image, site settings, and admin@example.com / changeme123
pnpm dev                                   # http://localhost:3010
```

`SITE_URL` (default `http://localhost:3010`) makes canonicals, sharing images and structured
data absolute. Search engines are kept out unless `SITE_INDEXABLE=true`, which is for a live
deployment only.

The ports are 5434 and 3010 so they don't clash with other local projects on 5432/5433 and
3000/3001.

## What it shows

- **Pages** with a title, summary, optional image and rich text, arranged in a tree. An editor types one
  `slug`, and `path` is built from the parent chain (`parentPathHooks`, `pathField`). Moving or
  renaming a page moves its children with it. Top-level pages can't take `admin`, `api` or
  `next`.
- **Drafts and live preview.** *Save draft* keeps the published page live. Preview and the
  live preview pane go through `/next/preview`, which only a signed-in editor can open; anyone
  else gets a 404. In draft mode the page shows Payload's admin bar and refreshes on each save.
- **Hardening** (`hardenBuiltConfig`): no anonymous writes, Payload's own collections closed,
  bulk edit off, document locking off. Frontend reads go through `queryAsPublic` /
  `queryAsUser`, so none can skip access control by mistake.
- **Cache clearing**: a published save refreshes every route straight away.
- **Search and sharing**: every page has a tab (`withSeoTab`) for its search title,
  description, sharing image and "Hide from search engines". The tab previews the Google
  result, the sharing card and the published page's structured data. Empty fields fall back
  to the page's summary and image, then to **Site settings** (`siteSeoField`: site name,
  default description and image, legal name, logo, AI crawler policy). `src/lib/seo.ts` builds
  the page's `<head>` and schema.org graph with the same fallbacks, and `app/robots.ts` builds
  robots.txt.
- **Media**: uploads with required alt text and two sizes (`card`, `share`), stored on local
  disk in `apps/web/media/` (gitignored). A real deployment needs a storage adapter.
- **Authorship**: *Created by* and *Last saved by* on pages, media and site settings.
- **Admin theme**: the shared theme, with the site's blue and placeholder mark
  (`(payload)/custom.css`, `src/admin/graphics.tsx`).

## The theme

A neutral light theme on Tailwind's own grey and blue scales, with the system font
(`apps/web/src/app/(frontend)/globals.css`). The placeholder mark is `SiteMark` in
`src/components/site-logo.tsx`, also used for `app/icon.svg` and the admin. To rebrand,
change those, the `--admin-accent` values in `(payload)/custom.css`, and the name "Example"
(the site settings default, the header and footer, and `lib/seo.ts`'s fallback).

## Changing the schema

Migrations only, never push:

```bash
pnpm payload migrate:create <name>          # after any collection change; read the SQL
pnpm payload migrate
pnpm --filter @repo/web generate:types
pnpm --filter @repo/web generate:importmap  # after adding an admin component
```

## Checks

```bash
pnpm gates    # biome, tsc in every package, vitest
pnpm build
```
