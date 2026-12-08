import path from "node:path";
import { fileURLToPath } from "node:url";

import { postgresAdapter } from "@payloadcms/db-postgres";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { clearCacheOnWrite, EVERY_ROUTE } from "@repo/payload/cache";
import {
  disableDocumentLocking,
  hardenBuiltConfig,
} from "@repo/payload/hardening";
import { buildConfig } from "payload";
import sharp from "sharp";

import { Media } from "./collections/Media";
import { Pages } from "./collections/Pages";
import { Users } from "./collections/Users";
import { SiteSettings } from "./globals/SiteSettings";

const dirname = path.dirname(fileURLToPath(import.meta.url));

const config = buildConfig({
  admin: {
    user: Users.slug,
    // The shared admin theme maps Payload's light palette only.
    theme: "light",
    components: {
      logout: { Button: "@repo/payload/admin/sign-out-button#SignOutButton" },
      graphics: {
        Icon: "/admin/graphics#AdminIcon",
        Logo: "/admin/graphics#AdminLogo",
      },
    },
    meta: { titleSuffix: "— Payload example" },
    // Payload writes src/app/(payload)/admin/importMap.js from what it finds here.
    // Regenerate with `pnpm payload generate:importmap` after adding an admin component.
    importMap: { baseDir: path.resolve(dirname) },
  },
  collections: [Users, Pages, Media],
  globals: [SiteSettings],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || "",
  typescript: { outputFile: path.resolve(dirname, "payload-types.ts") },
  // The schema changes through migrations, never push: change the config, then
  // `pnpm payload migrate:create <name>` and `pnpm payload migrate`.
  db: postgresAdapter({
    pool: { connectionString: process.env.DATABASE_URI || "" },
    push: false,
    migrationDir: path.resolve(dirname, "migrations"),
  }),
  plugins: [
    // Lock rows are written on every open of an edit view and expire on a timer, so they
    // never stopped two editors overwriting each other. Versions record who changed what.
    disableDocumentLocking,
    // Any published write marks every route stale. Users are not content.
    clearCacheOnWrite({ clears: () => [EVERY_ROUTE], skip: ["users"] }),
  ],
  // Image sizes for Media. Works with sharp's install script denied (pnpm-workspace.yaml):
  // it loads a prebuilt binary.
  sharp,
});

// Closes what Payload leaves open: anonymous writes, default access on its own jobs,
// migrations and preferences collections, and bulk edit. Runs on the built config so it
// sees the collections Payload adds after the plugins.
export default config.then((built) => hardenBuiltConfig({ config: built }));
