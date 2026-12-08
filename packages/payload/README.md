# @repo/payload

The parts of a Payload 3 setup that any Next app in this monorepo would otherwise write again: field builders, hooks, access rules, hardening, cache clearing on write, draft preview and a handful of admin components. TypeScript source with no build step, like every package here. The host lists it in `transpilePackages`.

Nothing here names a collection the host has not passed in. Slugs, linkable collections, reserved paths and what a write clears are all arguments.

## Setting up an app

```ts
// payload.config.ts
import { clearCacheOnWrite, EVERY_ROUTE } from "@repo/payload/cache";
import { disableDocumentLocking, hardenBuiltConfig } from "@repo/payload/hardening";

const config = buildConfig({
  admin: {
    components: { logout: { Button: "@repo/payload/admin/sign-out-button#SignOutButton" } },
  },
  plugins: [
    disableDocumentLocking,
    clearCacheOnWrite({ clears: () => [EVERY_ROUTE], skip: ["users"] }),
  ],
  // …
});

export default config.then((built) => hardenBuiltConfig({ config: built }));
```

Then:

- **Auth collection:** `hooks: { afterLogin: [endDraftMode], afterLogout: [endDraftMode] }` (from `@repo/payload/preview/routes`).
- **Preview routes:** add `app/(frontend)/next/preview/route.ts` (`export const GET = createPreviewRoute({ signedInRequest })`) and `…/next/exit-preview/route.ts` (`export const POST = exitPreviewRoute`). Add `next` to `reservedRoots` so no page can take that address.
- **Frontend layout:** in draft mode, render `<PreviewAdminBar />` first in `<body>` and `<LivePreviewListener />` beside it (from `@repo/payload/preview/client`).
- **Admin stylesheet:** `(payload)/layout.tsx` imports `@repo/payload/admin/theme.css` just before its own `custom.css`, which sets the brand variables (see the theme's header). Use a module import, not an `@import` in `custom.css`: under `next dev`, Tailwind's PostCSS plugin cannot resolve a package specifier.
- **After first use:** run `payload generate:importmap`. Admin components are referenced as `@repo/payload/admin/<name>#Export`, which the import map resolves as a module specifier. Then `migrate:create`, because turning document locking off drops the `payload_locked_documents` tables.

## What is in it

| Import | What it is |
|---|---|
| `@repo/payload/fields` | `perCollection` (a block's `dbName` per parent table) · `derivedJsonField` (a block field filled on read, never stored, and never `virtual`) · `authorshipFields` + `trackAuthorship` · `pathField` · `seoField` (the `seo` group) · `seoTab` / `withSeoTab` (a model's fields in Content and *Search and sharing* tabs, with live previews; unnamed tabs, so no schema change) · `siteSeoField` (site name, default description and image, legal name, logo and the AI crawler policy, for a settings global) · `llmsTxtField` (an intro and sections of chosen pages for `/llms.txt`) · `createLinkField` (internal / external / file / anchor) · `rowLabel` · `scheduleExplainerField` · `previewLinkField` (a button previewing `{path}/{suffix}`, for a second address a document owns without a record) · `whereUsedField` (*Where this {noun} is used*: every place a shared record is shown, each a link to where it is edited) · `sharedSaveButton` (an edit view's Save button that waits for confirmation when more than one block shows the record) |
| `@repo/payload/access` | `readPublished` (drafts for signed-in users, published for everyone else) · `nobody` |
| `@repo/payload/hooks` | `parentPathHooks`: a stored `path` computed from a `parent` chain, cascaded to descendants, refusing cycles and reserved first segments |
| `@repo/payload/hardening` | `disableDocumentLocking` · `hardenBuiltConfig` (no anonymous writes; Payload's jobs, migrations and preferences closed; bulk edit off; no locks) · `findHardeningProblems` · `queryAsUser` · `bindQueries` → `{ queryAsPublic, signedInRequest }` |
| `@repo/payload/cache` | `clearCacheOnWrite` (a plugin adding clearing hooks to every collection and global) · `clearCache` · `EVERY_ROUTE` · tag helpers · `findUnclearedWrites` |
| `@repo/payload/preview` | `previewAdmin` (`livePreview` + `preview` from one path function) · `storedPath` · `previewUrl` · `PREVIEW_BREAKPOINTS` |
| `@repo/payload/usage` | `whereUsedEndpoint` (`GET /api/{collection}/:id/where-used` for a shared collection; `extra` adds places outside blocks, such as a global's own fields) · `NO_BLOCKS` (the finder for a record no block places) · `byReference` (the usual finder: blocks whose field holds the id) · `findUsage` · `UsageSources` (where the host's blocks can go, including container blocks such as tabs) · `countUses` · `adminPathOf` |
| `@repo/payload/seo` | Structured data: `jsonLdGraph`, `serializeJsonLd` (escapes `<`), and builders joined by `@id` — `organization`, `webSite`, `webPage`, `breadcrumbList`, `article`, `person`, `faqQuestions`, `localBusiness`, `videoObject` (`null` without a thumbnail and upload date), `itemList`. Words: `composeTitle`, `pickDescription`, `lexicalPlainText`, `parseOpeningHours`, `SEO_LENGTHS` — shared by the site's `<head>` and the admin's preview. Crawlers: `robotsFor` (robots.txt rules from "is this the live deployment" and an AI policy, `allow` / `search-only` / `block`, with `AI_TRAINING_CRAWLERS`, `AI_SEARCH_CRAWLERS`, `AI_CRAWLER_POLICIES`, `welcomesAiSearch`), `findSitemapRecords` + `sitemapEntries` (published, non-hidden records to sitemap rows), `llmsTxt` (the llmstxt.org Markdown) |
| `@repo/payload/seo/json-ld-script` | `JsonLd`, the `<script type="application/ld+json">` (a Server Component) |
| `@repo/payload/preview/routes` | `createPreviewRoute` · `exitPreviewRoute` · `endDraftMode` (server only) |
| `@repo/payload/preview/client` | `LivePreviewListener` (refresh on save) · `PreviewAdminBar` |
| `@repo/payload/admin/*` | `path-field`, `authorship-field`, `row-label`, `schedule-explainer`, `sign-out-button`, `preview-link`, `where-used`, `shared-save-button`, `seo-preview` (the Search and sharing tab: Google result, social card, the published page's structured data, and `SeoLength` under the title and description), `grid` (helpers for a grid editor over fixed cell slots), `theme.css` |

## Decisions worth knowing

- **Preview refreshes on save rather than as you type.** `RefreshRouteOnSave` re-renders the route's Server Components when the admin saves, so templates stay Server Components. Autosave is off, so the frame updates on Save draft.
- **There is no preview secret.** Being signed in is the gate, and any refusal answers 404. Only a relative address is followed.
- **Reads in draft mode go through `queryAsUser`**, so the editor's access decides what they see. A draft-mode cookie with no session behind it reads the published site.
- **A shared record lists where it is used, linked to the admin, not to a preview.** An editor goes to the page and previews it there. Nothing picks a page for them, so a form has no Preview button of its own.
- **A shared record warns before a save that changes several pages.** `sharedSaveButton` replaces Payload's Save for a record blocks place by reference. It says nothing when one block or none shows the record, and asks even when the places cannot be fetched.
- **A draft saved over a draft clears no cache.** Nothing published changed, and draft mode skips the cache anyway.
- **Clearing outside a Next request is a quiet no-op.** Seeds, scripts and jobs write without failing, and the route's `revalidate` interval catches up.
- **`hardenBuiltConfig` runs on the built config**, not as a plugin. Payload adds its own collections after every plugin, and those are among what it closes.

## Tests

`vitest run` covers the hardening (ported with its specs) and every new piece: cache clearing, the clearing plugin, preview URLs, the field helpers, the parent-path hooks and the where-used finder (against a fake local API).
