/*
 * Structured data (schema.org JSON-LD) for a page, as plain objects. Builders for the types a
 * content site uses, a graph that joins them, and a serialiser safe to put in a `<script>`.
 *
 * - **One graph per page, nodes joined by `@id`.** A page's `WebPage` names its `BreadcrumbList`,
 *   the `WebSite` it is part of and the thing it is about (`mainEntity`). The organisation and the
 *   website have one `@id` each for the whole site (`{site}/#organization`, `{site}/#website`), so
 *   every page's graph points at the same two things.
 * - **Empty values are dropped**, recursively: `undefined`, `null`, `""` and `[]`. A builder can be
 *   handed a record's fields as they come, and a missing description leaves no `"description": null`.
 * - **No validation beyond types.** What Google needs for a rich result (an image, a date, a
 *   thumbnail) is the caller's decision; a builder that cannot be given it should not be called.
 *   `videoObject` is the exception, because without a thumbnail and an upload date Google ignores
 *   the whole node: it returns `null`.
 */

export type JsonLdNode = { "@type": string | string[]; [key: string]: unknown };

/** A reference to a node by `@id`. */
export type JsonLdRef = { "@id": string };

export type JsonLdGraph = {
  "@context": "https://schema.org";
  "@graph": JsonLdNode[];
};

const isEmpty = (value: unknown) =>
  value === undefined ||
  value === null ||
  value === "" ||
  (Array.isArray(value) && value.length === 0);

/** `value` with every empty field removed, at every depth. */
export function compact<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(compact).filter((item) => !isEmpty(item)) as T;
  }
  if (value && typeof value === "object" && !(value instanceof Date)) {
    const entries = Object.entries(value)
      .map(([key, item]) => [key, compact(item)] as const)
      .filter(([, item]) => !isEmpty(item));
    return Object.fromEntries(entries) as T;
  }
  return value;
}

/** The nodes as one schema.org graph, with empty values removed. */
export function jsonLdGraph(
  nodes: (JsonLdNode | null | undefined | false)[],
): JsonLdGraph {
  return {
    "@context": "https://schema.org",
    "@graph": compact(nodes.filter((node): node is JsonLdNode => !!node)),
  };
}

/**
 * JSON for a `<script type="application/ld+json">`. `<` is escaped so a value holding
 * `</script>` cannot end the element (the escape Next's JSON-LD guide uses), and so are the two
 * line separators JavaScript once refused inside a string.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/** An absolute URL for a path on the site. `""` and `"/"` are the home page. */
export function absoluteUrl(site: string, path: string): string {
  const base = site.replace(/\/+$/, "");
  const rest = path.replace(/^\/+/, "");
  return rest ? `${base}/${rest}` : `${base}/`;
}

/** The site-wide `@id`s: one organisation, one website. */
export function siteIds(site: string) {
  const home = absoluteUrl(site, "");
  return {
    organization: `${home}#organization`,
    website: `${home}#website`,
  };
}

/** A page's `@id`s, built from its absolute URL. */
export function pageIds(url: string) {
  return {
    webPage: `${url}#webpage`,
    breadcrumb: `${url}#breadcrumb`,
    primaryImage: `${url}#primaryimage`,
    mainEntity: `${url}#main`,
  };
}

const ref = (id: string | undefined): JsonLdRef | undefined =>
  id ? { "@id": id } : undefined;

export type ImageInput = {
  url: string;
  width?: number | null;
  height?: number | null;
  caption?: string | null;
};

/** An `ImageObject`, or a bare URL when nothing more is known. */
export function imageObject(image: ImageInput | string, id?: string) {
  if (typeof image === "string") return image;
  return {
    "@type": "ImageObject",
    "@id": id,
    url: image.url,
    contentUrl: image.url,
    width: image.width ?? undefined,
    height: image.height ?? undefined,
    caption: image.caption ?? undefined,
  };
}

export type ContactPointInput = {
  telephone: string;
  contactType: string;
  areaServed?: string;
};

export function organization({
  site,
  name,
  legalName,
  alternateName,
  description,
  logo,
  sameAs,
  contactPoints,
  type = "Organization",
}: {
  site: string;
  name: string;
  legalName?: string | null;
  alternateName?: string | null;
  description?: string | null;
  logo?: ImageInput | string | null;
  /** The organisation's own profiles elsewhere: social accounts, Wikipedia. */
  sameAs?: string[];
  contactPoints?: ContactPointInput[];
  /** A subtype such as `"LocalBusiness"`; `Organization` by default. */
  type?: string;
}): JsonLdNode {
  const home = absoluteUrl(site, "");
  return {
    "@type": type,
    "@id": siteIds(site).organization,
    name,
    legalName,
    alternateName,
    description,
    url: home,
    // Always an ImageObject with an @id, even from a bare URL, so `image` can point at it.
    logo: logo
      ? imageObject(
          typeof logo === "string" ? { url: logo } : logo,
          `${home}#logo`,
        )
      : undefined,
    image: logo ? ref(`${home}#logo`) : undefined,
    sameAs,
    contactPoint: contactPoints?.map((point) => ({
      "@type": "ContactPoint",
      ...point,
    })),
  };
}

export function webSite({
  site,
  name,
  alternateName,
  description,
  inLanguage,
}: {
  site: string;
  name: string;
  alternateName?: string | null;
  description?: string | null;
  inLanguage?: string;
}): JsonLdNode {
  const ids = siteIds(site);
  return {
    "@type": "WebSite",
    "@id": ids.website,
    url: absoluteUrl(site, ""),
    name,
    alternateName,
    description,
    inLanguage,
    publisher: ref(ids.organization),
  };
}

export type PageType =
  | "WebPage"
  | "CollectionPage"
  | "ProfilePage"
  | "FAQPage"
  | "AboutPage"
  | "ContactPage"
  | "ItemPage";

export function webPage({
  site,
  url,
  name,
  description,
  types = ["WebPage"],
  image,
  datePublished,
  dateModified,
  hasBreadcrumb = true,
  mainEntity,
  inLanguage,
}: {
  site: string;
  /** The page's absolute URL. */
  url: string;
  name: string;
  description?: string | null;
  /** More than one when the page is two things at once: `["ProfilePage", "FAQPage"]`. */
  types?: PageType[];
  image?: ImageInput | null;
  datePublished?: string | null;
  dateModified?: string | null;
  /** Whether a `breadcrumbList` with this page's URL is in the same graph. */
  hasBreadcrumb?: boolean;
  /** What the page is about: a reference, or nodes inline (an FAQ's questions). */
  mainEntity?: JsonLdRef | unknown[] | null;
  inLanguage?: string;
}): JsonLdNode {
  const ids = pageIds(url);
  const unique = [...new Set(types)];
  return {
    "@type": unique.length === 1 ? unique[0] : unique,
    "@id": ids.webPage,
    url,
    name,
    description,
    inLanguage,
    isPartOf: ref(siteIds(site).website),
    primaryImageOfPage: image
      ? imageObject(image, ids.primaryImage)
      : undefined,
    datePublished,
    dateModified,
    breadcrumb: hasBreadcrumb ? ref(ids.breadcrumb) : undefined,
    mainEntity: mainEntity ?? undefined,
  };
}

export type BreadcrumbInput = { name: string; url?: string | null };

/**
 * The trail, first to last. The last item may have no URL (it is the page itself), and takes
 * the page's.
 */
export function breadcrumbList({
  url,
  items,
}: {
  /** The page's absolute URL. */
  url: string;
  items: BreadcrumbInput[];
}): JsonLdNode | null {
  if (items.length === 0) return null;
  return {
    "@type": "BreadcrumbList",
    "@id": pageIds(url).breadcrumb,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url ?? (index === items.length - 1 ? url : undefined),
    })),
  };
}

export type PersonInput = {
  name: string;
  url?: string | null;
  jobTitle?: string | null;
  description?: string | null;
  image?: ImageInput | string | null;
  /** The organisation's `@id`, from `siteIds`. */
  worksFor?: string;
  id?: string;
};

export function person(input: PersonInput): JsonLdNode {
  return {
    "@type": "Person",
    "@id": input.id,
    name: input.name,
    url: input.url,
    jobTitle: input.jobTitle,
    description: input.description,
    image: input.image ? imageObject(input.image) : undefined,
    worksFor: ref(input.worksFor),
  };
}

export function article({
  site,
  url,
  headline,
  description,
  image,
  datePublished,
  dateModified,
  author,
  section,
  keywords,
  type = "Article",
}: {
  site: string;
  url: string;
  headline: string;
  description?: string | null;
  image?: ImageInput | null;
  datePublished?: string | null;
  dateModified?: string | null;
  /** A named writer; absent, the organisation is the author. */
  author?: string | null;
  section?: string | null;
  keywords?: string[];
  type?: "Article" | "BlogPosting" | "NewsArticle";
}): JsonLdNode {
  const ids = pageIds(url);
  const org = siteIds(site).organization;
  return {
    "@type": type,
    "@id": ids.mainEntity,
    headline: headline.length > 110 ? `${headline.slice(0, 109)}…` : headline,
    description,
    image: image ? ref(ids.primaryImage) : undefined,
    datePublished,
    dateModified: dateModified ?? datePublished,
    author: author ? { "@type": "Person", name: author } : ref(org),
    publisher: ref(org),
    articleSection: section,
    keywords,
    mainEntityOfPage: ref(ids.webPage),
    isPartOf: ref(ids.webPage),
  };
}

export type QuestionInput = { question: string; answer: string };

/** An FAQ's questions, for a `FAQPage`'s `mainEntity`. Blank ones are skipped. */
export function faqQuestions(items: QuestionInput[]) {
  return items
    .filter((item) => item.question.trim() && item.answer.trim())
    .map((item) => ({
      "@type": "Question",
      name: item.question.trim(),
      acceptedAnswer: { "@type": "Answer", text: item.answer.trim() },
    }));
}

export type PostalAddressInput = {
  streetAddress?: string | null;
  addressLocality?: string | null;
  addressRegion?: string | null;
  postalCode?: string | null;
  addressCountry?: string | null;
};

export type OpeningHoursInput = {
  dayOfWeek: DayOfWeek[];
  opens: string;
  closes: string;
};

export function localBusiness({
  site,
  name,
  url,
  address,
  telephone,
  openingHours,
  image,
  type = "LocalBusiness",
  id,
}: {
  site: string;
  name: string;
  url?: string | null;
  /** Structured when it can be read; text otherwise. */
  address?: PostalAddressInput | string | null;
  telephone?: string | null;
  openingHours?: OpeningHoursInput[];
  image?: ImageInput | string | null;
  type?: string;
  id?: string;
}): JsonLdNode {
  return {
    "@type": type,
    "@id": id,
    name,
    url,
    image: image ? imageObject(image) : undefined,
    telephone,
    address:
      typeof address === "string"
        ? address
        : address
          ? { "@type": "PostalAddress", ...address }
          : undefined,
    openingHoursSpecification: openingHours?.map((hours) => ({
      "@type": "OpeningHoursSpecification",
      ...hours,
    })),
    parentOrganization: ref(siteIds(site).organization),
  };
}

/**
 * A video, or `null` when Google could not use it: a `VideoObject` needs a name, a thumbnail
 * and an upload date.
 */
export function videoObject({
  name,
  description,
  thumbnailUrl,
  uploadDate,
  embedUrl,
  contentUrl,
  duration,
}: {
  name: string;
  description?: string | null;
  thumbnailUrl?: string | null;
  uploadDate?: string | null;
  embedUrl?: string | null;
  contentUrl?: string | null;
  /** ISO 8601, as `PT2M30S`. */
  duration?: string | null;
}): JsonLdNode | null {
  if (!name || !thumbnailUrl || !uploadDate) return null;
  return {
    "@type": "VideoObject",
    name,
    description: description || name,
    thumbnailUrl,
    uploadDate,
    embedUrl,
    contentUrl,
    duration,
  };
}

/** The records a listing shows, in order. */
export function itemList({
  url,
  items,
}: {
  url: string;
  items: { name: string; url: string }[];
}): JsonLdNode | null {
  if (items.length === 0) return null;
  return {
    "@type": "ItemList",
    "@id": `${url}#itemlist`,
    numberOfItems: items.length,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      url: item.url,
    })),
  };
}

export type DayOfWeek =
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday"
  | "Sunday";
