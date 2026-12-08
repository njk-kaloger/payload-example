import {
  authorshipFields,
  siteSeoField,
  trackAuthorship,
} from "@repo/payload/fields";
import type { GlobalConfig } from "payload";

/**
 * Site-wide settings. For now, the shared package's *Search and sharing* group: the site's
 * name (the end of every page title), the default description and sharing image, the
 * organisation's legal name and logo for structured data, and what AI crawlers may do
 * (`app/robots.ts`). The pages' Search and sharing tabs preview with these.
 */
export const SiteSettings: GlobalConfig = {
  slug: "site-settings",
  label: "Site settings",
  // Every page's <head> reads it, and the admin's previews fetch it.
  access: { read: () => true },
  hooks: { beforeChange: [trackAuthorship] },
  versions: { max: 25 },
  fields: [siteSeoField({ defaultSiteName: "Example" }), ...authorshipFields()],
};
