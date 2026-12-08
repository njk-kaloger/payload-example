import type {
  CollectionSlug,
  Condition,
  Field,
  GroupField,
  Tab,
  TabsField,
  UIField,
} from "payload";

import { AI_CRAWLER_POLICIES } from "../seo/robots";
import { SEO_LENGTHS } from "../seo/text";

/*
 * Search and sharing: what a page tells search engines and social networks, edited in a tab of
 * its own beside the content.
 *
 * - **`seoField`** is the data: a group named `seo` holding a title, a description, a share image
 *   and "Hide from search engines". Every field is optional; empty, the site falls back to the
 *   record's own words. Four fields an editor can understand without help, where
 *   `@payloadcms/plugin-seo` adds generators.
 * - **`seoTab`** is that group in a "Search and sharing" tab, under previews of the result: the
 *   Google listing and the social card, worked out from the form as it is being edited with the
 *   same fallbacks the site uses (`composeTitle`, `pickDescription`), and the structured data the
 *   published page carries. The title and description show their length as they are typed.
 * - **`withSeoTab`** wraps a model's fields in two tabs, Content and Search and sharing. The tabs
 *   are unnamed, so the data and the database columns do not change; fields shown in the sidebar
 *   stay there, because Payload only draws top-level sidebar fields.
 * - **`siteSeoField`** is the site-wide half, for a settings global: the site's name (the end of
 *   every title), a default description and share image, and the organisation's legal name and
 *   logo for its structured data, and what AI crawlers may do (`/robots.txt`). The tab's
 *   previews read it.
 * - **`llmsTxtField`** is what `/llms.txt` lists: a few words about the site and sections of
 *   chosen pages. Empty, the site lists its top-level pages.
 */

export type SeoFieldOptions = {
  /** The upload collection the share image comes from. */
  media?: CollectionSlug;
  /** Words under the description box saying what an empty one falls back to. */
  descriptionFallback?: string;
  /** Words under the image saying what an empty one falls back to. */
  imageFallback?: string;
  condition?: Condition;
};

const lengthMeter = (limits: { ideal: number; max: number; min?: number }) => ({
  path: "@repo/payload/admin/seo-preview#SeoLength",
  clientProps: limits,
});

export function seoField({
  media = "media" as CollectionSlug,
  descriptionFallback = "the page's own summary",
  imageFallback = "the page's banner image",
  condition,
  sidebar = true,
}: SeoFieldOptions & {
  /** In the sidebar, as before the tab; `seoTab` puts it in the main column. */
  sidebar?: boolean;
} = {}): GroupField {
  return {
    name: "seo",
    type: "group",
    label: sidebar ? "SEO" : false,
    admin: {
      ...(sidebar
        ? {
            position: "sidebar",
            description:
              "Optional overrides. Left empty, the page's own words are used.",
          }
        : { hideGutter: true }),
      ...(condition ? { condition } : {}),
    },
    fields: [
      {
        name: "title",
        type: "text",
        label: "Title in search results",
        admin: {
          description: `Used exactly as written, so include the site's name if you want it. Empty: the page's title followed by the site's name. Google shows about ${SEO_LENGTHS.title.ideal} characters.`,
          components: { afterInput: [lengthMeter(SEO_LENGTHS.title)] },
        },
      },
      {
        name: "description",
        type: "textarea",
        label: "Description in search results",
        admin: {
          description: `One or two sentences saying what the page offers. Empty: ${descriptionFallback}, then the site's default. Google shows about ${SEO_LENGTHS.description.ideal} characters.`,
          components: { afterInput: [lengthMeter(SEO_LENGTHS.description)] },
        },
      },
      {
        name: "image",
        type: "upload",
        relationTo: media,
        label: "Sharing image",
        admin: {
          description: `Shown when the page is shared on Facebook, LinkedIn or in a message. 1200×630 or larger, with nothing important near the edges. Empty: ${imageFallback}, then the site's default.`,
        },
      },
      {
        name: "noIndex",
        type: "checkbox",
        label: "Hide from search engines",
        defaultValue: false,
        admin: {
          description:
            "Asks search engines not to list this page. It stays public and linkable, and its links are still followed.",
        },
      },
    ],
  };
}

/** Where the previews find the page's address. */
export type SeoPathSource =
  /** A field holding the stored path, without a leading slash. */
  | { field: string }
  /** Always the same address: `""` for the home page. */
  | { fixed: string }
  /** The `path` in the document's live preview address, for a page whose path is worked out. */
  | { preview: true };

export type SeoTabOptions = SeoFieldOptions & {
  /** The field holding the record's own title. */
  titleFrom?: string;
  /** Fields the description falls back to, in order: `["lead"]`. */
  descriptionFrom?: string[];
  /** Upload fields the share image falls back to, in order: `["heroImage"]`. */
  imageFrom?: string[];
  path?: SeoPathSource;
  /** The settings global holding `siteSeoField`, for the site's name and defaults. */
  site?: { global: string; field?: string };
  /** The site's name when the settings cannot be read. */
  siteName?: string;
  label?: string;
};

export type SeoPreviewProps = {
  titleFrom: string;
  descriptionFrom: string[];
  imageFrom: string[];
  path: SeoPathSource;
  site?: { global: string; field: string };
  siteName: string;
  media: string;
};

export function seoTab({
  media = "media" as CollectionSlug,
  titleFrom = "title",
  descriptionFrom = [],
  imageFrom = [],
  path = { field: "path" },
  site,
  siteName = "Home",
  label = "Search and sharing",
  descriptionFallback,
  imageFallback,
  condition,
}: SeoTabOptions = {}): Tab {
  const preview: UIField = {
    name: "seoPreview",
    type: "ui",
    admin: {
      disableListColumn: true,
      components: {
        Field: {
          path: "@repo/payload/admin/seo-preview#SeoPreview",
          clientProps: {
            titleFrom,
            descriptionFrom,
            imageFrom,
            path,
            site: site
              ? { global: site.global, field: site.field ?? "search" }
              : undefined,
            siteName,
            media,
          } satisfies SeoPreviewProps,
        },
      },
    },
  };
  return {
    label,
    description:
      "How this page looks in Google and when someone shares it. Everything here is optional: left empty, the page's own words and pictures are used.",
    ...(condition ? { admin: { condition } } : {}),
    fields: [
      preview,
      seoField({
        media,
        descriptionFallback,
        imageFallback,
        condition,
        sidebar: false,
      }),
    ],
  };
}

const inSidebar = (field: Field) =>
  "admin" in field &&
  (field.admin as { position?: string } | undefined)?.position === "sidebar";

/**
 * A model's fields in two tabs, Content and Search and sharing, with its sidebar fields left
 * at the top level where Payload draws them. Pass the fields without `seoField`.
 */
export function withSeoTab(
  fields: Field[],
  options: SeoTabOptions & { contentLabel?: string } = {},
): Field[] {
  const tabs: TabsField = {
    type: "tabs",
    tabs: [
      {
        label: options.contentLabel ?? "Content",
        fields: fields.filter((field) => !inSidebar(field)),
      },
      seoTab(options),
    ],
  };
  return [tabs, ...fields.filter(inSidebar)];
}

/**
 * The site-wide search and sharing settings, for a settings global. `seoTab`'s previews and the
 * site's `<head>` and structured data read them.
 */
export function siteSeoField({
  name = "search",
  media = "media" as CollectionSlug,
  defaultSiteName,
}: {
  name?: string;
  media?: CollectionSlug;
  defaultSiteName?: string;
} = {}): GroupField {
  return {
    name,
    type: "group",
    label: "Search and sharing",
    admin: {
      description:
        "What every page tells search engines and social networks unless it says otherwise.",
    },
    fields: [
      {
        name: "siteName",
        type: "text",
        label: "Site name",
        ...(defaultSiteName ? { defaultValue: defaultSiteName } : {}),
        admin: {
          description:
            "Ends every page's title in search results (“Contact us | Example”) and names the website in its structured data. Keep it short.",
        },
      },
      {
        name: "defaultDescription",
        type: "textarea",
        label: "Default description",
        admin: {
          description:
            "For a page with no description and no summary of its own, and for the home page's organisation details. One or two sentences.",
        },
      },
      {
        name: "defaultImage",
        type: "upload",
        relationTo: media,
        label: "Default sharing image",
        admin: {
          description:
            "Shown when a page with no picture of its own is shared. 1200×630 or larger.",
        },
      },
      {
        name: "legalName",
        type: "text",
        label: "Organisation's legal name",
        admin: {
          description:
            "The registered name, such as Example Holdings Pty Ltd. Given to search engines with the site name, so they can tell who runs the site.",
        },
      },
      {
        name: "logo",
        type: "upload",
        relationTo: media,
        label: "Logo for search engines",
        admin: {
          description:
            "A square PNG or JPG at least 112 pixels across, on a plain background. Google may show it beside results. Empty: the site's icon.",
        },
      },
      {
        name: "aiCrawlers",
        type: "select",
        label: "AI crawlers",
        defaultValue: "search-only",
        options: AI_CRAWLER_POLICIES,
        admin: {
          description:
            "What the site asks of AI companies' crawlers in robots.txt. “Allow AI search” lets ChatGPT, Claude and Perplexity read pages to answer someone's question and link to them; “block AI training” asks the crawlers that collect pages to train models (and Google's and Apple's AI training) to stay away. Google and Bing search are not affected. Blocking all also takes down /llms.txt. Crawlers that ignore robots.txt are not stopped by it.",
        },
      },
    ],
  };
}

/**
 * `/llms.txt`: a short guide to the site for AI tools, in the llmstxt.org format. `linkTo`
 * names the collections a section can list.
 */
export function llmsTxtField({
  name = "llms",
  linkTo,
}: {
  name?: string;
  linkTo: CollectionSlug[];
}): GroupField {
  return {
    name,
    type: "group",
    label: "Guide for AI tools (llms.txt)",
    admin: {
      description:
        "A short list of the site's most useful pages at /llms.txt, which some AI assistants read to find their way around. Leave the sections empty and it lists the site's top-level pages. Pages hidden from search engines are never listed.",
    },
    fields: [
      {
        name: "intro",
        type: "textarea",
        label: "About the site",
        admin: {
          description:
            "A few sentences an AI assistant should know before reading on: who runs the site, who it is for, and anything easily got wrong. Shown under the default description from Search and sharing.",
        },
      },
      {
        name: "sections",
        type: "array",
        label: "Sections",
        labels: { singular: "Section", plural: "Sections" },
        admin: {
          description:
            "Groups of pages, each under a heading such as “Services” or “About us”. Each page is listed with its search description.",
        },
        fields: [
          {
            name: "heading",
            type: "text",
            label: "Heading",
            required: true,
            admin: { description: "Two or three words." },
          },
          {
            name: "links",
            type: "relationship",
            relationTo: linkTo,
            hasMany: true,
            label: "Pages",
            admin: {
              description:
                "In the order they should be listed. A page that is unpublished or hidden from search engines is left out.",
            },
          },
          {
            name: "optional",
            type: "checkbox",
            label: "Less important",
            defaultValue: false,
            admin: {
              description:
                "Lists these under “Optional”, which tells an AI tool it can skip them when it is short of room.",
            },
          },
        ],
      },
    ],
  };
}
