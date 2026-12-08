# AGENTS.md

A small example: Next.js 16 App Router, React 19, Payload 3 on Postgres, Tailwind v4, pnpm +
Turborepo. Read `README.md` first.

## Commands

From the repo root. pnpm 11.10.0, Node 24.

```bash
docker compose up -d          # Postgres on :5434
pnpm dev                      # :3010
pnpm gates                    # lint + check-types + test; run before reporting anything done
pnpm build                    # needs the database up
pnpm payload <command>        # Payload CLI in apps/web (migrate, migrate:create, run)
pnpm seed
```

When scripting, call binaries from `node_modules/.bin`. `pnpm exec` / `pnpm run` re-verify
dependencies first.

## Rules

- **Schema changes go through migrations, never push.** Run `migrate:create`, read the SQL,
  `migrate`, `generate:types`, then commit the `.ts` and `.json`.
- **Frontend reads go through `src/lib/cms.ts`** (`queryAsPublic`, or `queryAsUser` in draft
  mode). Don't call `getPayload` directly in routes: the local API skips access control.
- **`packages/payload` (`@repo/payload`) is meant to be reusable by any Payload app.** Nothing
  in it names this app's collections; slugs and paths are arguments. Keep it that way.
- Admin components are named by module path (`@repo/payload/admin/...#Export`,
  `/admin/graphics#AdminIcon`). Run `generate:importmap` after adding or renaming one.
- The theme lives in `(frontend)/globals.css`: a neutral light theme on Tailwind's grey and
  blue scales. Use tokens, not literals, and check text contrast: on white, use `gray-600` or
  darker for text and `blue-700` for links and buttons.
- Biome, not ESLint or Prettier. Tests live in the packages only.
