import { robotsFor } from "@repo/payload/seo";
import type { MetadataRoute } from "next";

import { getSiteSettings } from "@/lib/cms";
import { SITE_INDEXABLE } from "@/lib/site-url";

/*
 * robots.txt. Off the live deployment (`SITE_INDEXABLE` unset) it disallows everything. On it,
 * the AI crawlers setting in Site settings → Search and sharing decides which AI companies'
 * crawlers are welcome. The admin, API and preview routes are never crawled.
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const settings = await getSiteSettings().catch(() => null);
  return robotsFor({
    indexable: SITE_INDEXABLE,
    aiCrawlers: settings?.search?.aiCrawlers,
    disallow: ["/admin", "/api", "/next"],
    allow: ["/api/media/file/"],
  });
}
