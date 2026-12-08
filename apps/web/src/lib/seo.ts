import {
  absoluteUrl,
  breadcrumbList,
  composeTitle,
  type ImageInput,
  jsonLdGraph,
  organization,
  pickDescription,
  webPage,
  webSite,
} from "@repo/payload/seo";
import type { Metadata } from "next";

import type { Media, Page } from "@/payload-types";
import { getSiteSettings } from "./cms";
import { SITE_URL } from "./site-url";

/*
 * A page's <head> and structured data from its Search and sharing tab. Each value falls back
 * the same way the admin's preview does (`withSeoTab` options in collections/Pages.ts): the
 * SEO field, then the page's own summary or image, then the site's default. `composeTitle` and
 * `pickDescription` are shared with that preview, so what an editor sees is what is published.
 */

/** An upload that arrived populated (depth ≥ 1), or null. */
export const mediaOf = (value: unknown): Media | null =>
  value && typeof value === "object" && "url" in value && (value as Media).url
    ? (value as Media)
    : null;

const imageOf = (media: Media | null): ImageInput | null =>
  media?.url
    ? {
        url: absoluteUrl(SITE_URL, media.url),
        width: media.width ?? undefined,
        height: media.height ?? undefined,
      }
    : null;

/** The title, description and picture a page gives search engines. */
export async function searchSummary(page: Page) {
  const site = (await getSiteSettings()).search;
  const siteName = site?.siteName || "Example";
  return {
    siteName,
    site,
    title: composeTitle({
      seoTitle: page.seo?.title,
      title: page.title,
      siteName,
    }),
    description: pickDescription([
      page.seo?.description,
      page.summary,
      site?.defaultDescription,
    ]),
    image:
      mediaOf(page.seo?.image) ??
      mediaOf(page.image) ??
      mediaOf(site?.defaultImage),
  };
}

export async function pageMetadata(page: Page): Promise<Metadata> {
  const { title, description, image, siteName } = await searchSummary(page);
  const url = `/${page.path}`;
  const images = image?.url
    ? [
        {
          url: image.url,
          alt: image.alt,
          width: image.width ?? undefined,
          height: image.height ?? undefined,
        },
      ]
    : undefined;
  return {
    // Absolute: composeTitle has already added the site's name.
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      title,
      description,
      url,
      siteName,
      locale: "en_AU",
      ...(images ? { images } : {}),
    },
    twitter: {
      card: images ? "summary_large_image" : "summary",
      title,
      description,
      ...(images ? { images: images.map((item) => item.url) } : {}),
    },
    // "Hide from search engines": not listed, but its links are still followed.
    ...(page.seo?.noIndex ? { robots: { index: false, follow: true } } : {}),
  };
}

/** The page's schema.org graph: the organisation, the website, the page and its trail. */
export async function pageStructuredData(page: Page) {
  const { description, image, siteName, site } = await searchSummary(page);
  const url = absoluteUrl(SITE_URL, page.path ?? "");
  const parent =
    page.parent && typeof page.parent === "object" ? page.parent : null;
  return jsonLdGraph([
    organization({
      site: SITE_URL,
      name: siteName,
      legalName: site?.legalName,
      description: site?.defaultDescription,
      logo: imageOf(mediaOf(site?.logo)),
    }),
    webSite({
      site: SITE_URL,
      name: siteName,
      description: site?.defaultDescription,
      inLanguage: "en-AU",
    }),
    webPage({
      site: SITE_URL,
      url,
      name: page.title,
      description,
      image: imageOf(image),
      dateModified: page.updatedAt,
      inLanguage: "en-AU",
    }),
    breadcrumbList({
      url,
      items: [
        { name: "Home", url: absoluteUrl(SITE_URL, "") },
        ...(parent?.path
          ? [{ name: parent.title, url: absoluteUrl(SITE_URL, parent.path) }]
          : []),
        { name: page.title },
      ],
    }),
  ]);
}
