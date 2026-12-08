/*
 * The rules for `/robots.txt`, as Next's `MetadataRoute.Robots` object, from two decisions: whether
 * this deployment may be indexed at all, and what AI crawlers may do.
 *
 * - **Only a deployment marked indexable is crawled.** Anything else — staging, a preview build,
 *   a laptop — disallows everything and names no sitemap, because those deployments usually share
 *   the live site's address in their canonicals and would otherwise compete with it.
 * - **A page hidden from search engines is never disallowed here.** A crawler that may not fetch
 *   a page cannot see its `noindex`, so a disallowed page can stay listed from links alone. Hidden
 *   pages are left out of the sitemap instead.
 * - **AI crawlers are three policies.** `allow` lets every crawler in. `search-only` lets AI
 *   search and assistants fetch pages to answer a question (OAI-SearchBot, ChatGPT-User,
 *   Claude-SearchBot, Claude-User, PerplexityBot, Perplexity-User) and refuses the crawlers that
 *   collect training data (GPTBot, ClaudeBot, Google-Extended, Applebot-Extended, CCBot and
 *   others). `block` refuses both. Google-Extended and Applebot-Extended are not crawlers but
 *   tokens: refusing them keeps pages out of Gemini's and Apple's training while Googlebot and
 *   Applebot still index them for search.
 *
 * robots.txt is a request. The named companies say they honour it; it stops nobody else.
 *
 * A crawler named in a group of its own ignores the `*` group, so every named group repeats the
 * site's own disallows.
 */

export type AiCrawlerPolicy = "allow" | "search-only" | "block";

export const AI_CRAWLER_POLICIES: { label: string; value: AiCrawlerPolicy }[] =
  [
    {
      label: "Allow AI search, block AI training",
      value: "search-only",
    },
    { label: "Allow all AI crawlers", value: "allow" },
    { label: "Block all AI crawlers", value: "block" },
  ];

/** Crawlers that collect pages to train models. */
export const AI_TRAINING_CRAWLERS = [
  "GPTBot",
  "ClaudeBot",
  "anthropic-ai",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
  "meta-externalagent",
  "Bytespider",
] as const;

/** Crawlers that fetch pages to answer a question in AI search or an assistant. */
export const AI_SEARCH_CRAWLERS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
] as const;

export type RobotsRule = {
  userAgent: string | string[];
  allow?: string | string[];
  disallow?: string | string[];
};

export type Robots = {
  rules: RobotsRule[];
  sitemap?: string | string[];
  host?: string;
};

export function robotsFor({
  indexable,
  aiCrawlers,
  sitemap,
  disallow = [],
  allow = [],
}: {
  /** Whether this deployment is the one search engines should list. */
  indexable: boolean;
  /** Unset (Payload gives `null` for an empty field): `search-only`. */
  aiCrawlers?: AiCrawlerPolicy | null;
  /** The sitemap's absolute address. */
  sitemap?: string;
  /** Paths no crawler needs: the admin, the API, preview routes. */
  disallow?: string[];
  /** Exceptions inside them that should stay crawlable, such as uploaded images. */
  allow?: string[];
}): Robots {
  if (!indexable) return { rules: [{ userAgent: "*", disallow: "/" }] };
  const policy = aiCrawlers ?? "search-only";
  const site: RobotsRule = {
    userAgent: "*",
    ...(allow.length ? { allow } : {}),
    ...(disallow.length ? { disallow } : {}),
  };
  const refused = [
    ...(policy === "allow" ? [] : AI_TRAINING_CRAWLERS),
    ...(policy === "block" ? AI_SEARCH_CRAWLERS : []),
  ];
  const welcomed = policy === "search-only" ? [...AI_SEARCH_CRAWLERS] : [];
  return {
    rules: [
      site,
      // Named so the choice is visible in the file; they get exactly what everyone gets.
      ...(welcomed.length ? [{ ...site, userAgent: welcomed }] : []),
      ...(refused.length ? [{ userAgent: [...refused], disallow: "/" }] : []),
    ],
    ...(sitemap ? { sitemap } : {}),
  };
}

/** Whether AI tools are welcome to read the site at all: the switch for `/llms.txt`. */
export const welcomesAiSearch = (policy: AiCrawlerPolicy | null | undefined) =>
  policy !== "block";
