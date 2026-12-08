import { describe, expect, it } from "vitest";

import { llmsTxt } from "./llms";
import {
  AI_SEARCH_CRAWLERS,
  AI_TRAINING_CRAWLERS,
  robotsFor,
  welcomesAiSearch,
} from "./robots";
import { sitemapEntries } from "./sitemap";

const SITE = "https://www.example.com";
const OWN = { disallow: ["/admin"], allow: ["/api/media/file/"] };

describe("robotsFor", () => {
  it("shuts out everything on a deployment that is not the live site", () => {
    expect(
      robotsFor({ indexable: false, sitemap: `${SITE}/sitemap.xml` }),
    ).toEqual({ rules: [{ userAgent: "*", disallow: "/" }] });
  });

  it("lets AI search in and keeps AI training out by default", () => {
    const robots = robotsFor({
      indexable: true,
      sitemap: `${SITE}/sitemap.xml`,
      ...OWN,
    });
    const [everyone, search, training] = robots.rules;
    expect(everyone).toEqual({ userAgent: "*", ...OWN });
    // A named group replaces `*` for that crawler, so it repeats the site's own rules.
    expect(search).toEqual({ userAgent: [...AI_SEARCH_CRAWLERS], ...OWN });
    expect(training).toEqual({
      userAgent: [...AI_TRAINING_CRAWLERS],
      disallow: "/",
    });
    expect(robots.sitemap).toBe(`${SITE}/sitemap.xml`);
  });

  it("names no AI crawler when all are allowed, and refuses both lists when none are", () => {
    expect(
      robotsFor({ indexable: true, aiCrawlers: "allow", ...OWN }).rules,
    ).toHaveLength(1);
    const blocked = robotsFor({ indexable: true, aiCrawlers: "block" }).rules;
    expect(blocked).toHaveLength(2);
    expect(blocked[1].userAgent).toEqual([
      ...AI_TRAINING_CRAWLERS,
      ...AI_SEARCH_CRAWLERS,
    ]);
  });

  it("treats an unset policy as the default", () => {
    expect(robotsFor({ indexable: true, aiCrawlers: null }).rules).toHaveLength(
      3,
    );
    expect(welcomesAiSearch(null)).toBe(true);
    expect(welcomesAiSearch("block")).toBe(false);
  });
});

describe("sitemapEntries", () => {
  it("drops hidden and pathless records and lists each address once", () => {
    expect(
      sitemapEntries(SITE, [
        { path: "", updatedAt: "2026-12-01T00:00:00.000Z" },
        { path: "a" },
        { path: "a", updatedAt: "2026-12-02T00:00:00.000Z" },
        { path: "hidden", seo: { noIndex: true } },
        { path: null },
      ]),
    ).toEqual([
      { url: `${SITE}/`, lastModified: "2026-12-01T00:00:00.000Z" },
      { url: `${SITE}/a` },
    ]);
  });
});

describe("llmsTxt", () => {
  it("writes the llmstxt.org shape and skips empty sections", () => {
    expect(
      llmsTxt({
        name: "Example",
        summary: "What we do,\n in a line.",
        notes: "Some notes.",
        sections: [
          {
            heading: "Products",
            links: [
              {
                title: "Cover [new]",
                url: `${SITE}/cover`,
                description: "Help on the road.",
              },
              { title: "Plain", url: `${SITE}/plain` },
            ],
          },
          { heading: "Empty", links: [] },
          { heading: "Contact", lines: ["Sales: 13 00 00"] },
        ],
      }),
    ).toBe(
      `${[
        "# Example",
        "> What we do, in a line.",
        "Some notes.",
        "## Products",
        `- [Cover \\[new\\]](${SITE}/cover): Help on the road.\n- [Plain](${SITE}/plain)`,
        "## Contact",
        "- Sales: 13 00 00",
      ].join("\n\n")}\n`,
    );
  });
});
