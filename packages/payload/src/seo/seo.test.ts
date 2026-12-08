import { describe, expect, it } from "vitest";

import {
  absoluteUrl,
  article,
  breadcrumbList,
  faqQuestions,
  jsonLdGraph,
  localBusiness,
  organization,
  serializeJsonLd,
  videoObject,
  webPage,
} from "./json-ld";
import {
  composeTitle,
  lexicalPlainText,
  parseDays,
  parseOpeningHours,
  parseTime,
  pickDescription,
} from "./text";

const SITE = "https://www.example.com";

describe("serializeJsonLd", () => {
  it("cannot end the script element it sits in", () => {
    const out = serializeJsonLd({ name: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("</script>");
    expect(JSON.parse(out).name).toBe("</script><script>alert(1)</script>");
  });
});

describe("jsonLdGraph", () => {
  it("drops empty values at every depth and skips missing nodes", () => {
    const graph = jsonLdGraph([
      webPage({ site: SITE, url: `${SITE}/a`, name: "A", description: null }),
      null,
      false,
    ]);
    expect(graph["@context"]).toBe("https://schema.org");
    expect(graph["@graph"]).toHaveLength(1);
    const [page] = graph["@graph"];
    expect(page).not.toHaveProperty("description");
    expect(page.isPartOf).toEqual({ "@id": `${SITE}/#website` });
  });
});

describe("absoluteUrl", () => {
  it("joins a stored path to the site, the home page with its slash", () => {
    expect(absoluteUrl(`${SITE}/`, "about/team")).toBe(`${SITE}/about/team`);
    expect(absoluteUrl(SITE, "")).toBe(`${SITE}/`);
  });
});

describe("builders", () => {
  it("joins an article to its page, its picture and the organisation", () => {
    const node = article({
      site: SITE,
      url: `${SITE}/a`,
      headline: "A",
      image: { url: `${SITE}/a.jpg` },
      datePublished: "2026-01-02",
    });
    expect(node.mainEntityOfPage).toEqual({ "@id": `${SITE}/a#webpage` });
    expect(node.image).toEqual({ "@id": `${SITE}/a#primaryimage` });
    expect(node.author).toEqual({ "@id": `${SITE}/#organization` });
    expect(node.dateModified).toBe("2026-01-02");
  });

  it("names a writer when there is one", () => {
    const node = article({
      site: SITE,
      url: `${SITE}/a`,
      headline: "A",
      author: "Sam",
    });
    expect(node.author).toEqual({ "@type": "Person", name: "Sam" });
  });

  it("ends the breadcrumb on the page itself", () => {
    const node = breadcrumbList({
      url: `${SITE}/a/b`,
      items: [{ name: "Home", url: `${SITE}/` }, { name: "B" }],
    });
    expect(node?.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
      { "@type": "ListItem", position: 2, name: "B", item: `${SITE}/a/b` },
    ]);
  });

  it("gives a page two types when it is two things", () => {
    expect(
      webPage({
        site: SITE,
        url: `${SITE}/x`,
        name: "X",
        types: ["WebPage", "FAQPage", "WebPage"],
      })["@type"],
    ).toEqual(["WebPage", "FAQPage"]);
  });

  it("skips questions with no answer", () => {
    expect(
      faqQuestions([
        { question: "Q?", answer: "A." },
        { question: "Empty?", answer: " " },
      ]),
    ).toEqual([
      {
        "@type": "Question",
        name: "Q?",
        acceptedAnswer: { "@type": "Answer", text: "A." },
      },
    ]);
  });

  it("leaves out a video Google could not use", () => {
    expect(
      videoObject({ name: "V", thumbnailUrl: "t.jpg", uploadDate: null }),
    ).toBeNull();
    expect(
      videoObject({
        name: "V",
        thumbnailUrl: "t.jpg",
        uploadDate: "2026-01-01",
      })?.description,
    ).toBe("V");
  });

  it("gives a business a structured address when it has one, and its parent", () => {
    const node = localBusiness({
      site: SITE,
      name: "Sydney",
      address: { streetAddress: "1 Main St", addressLocality: "Sydney" },
    });
    expect(node.address).toEqual({
      "@type": "PostalAddress",
      streetAddress: "1 Main St",
      addressLocality: "Sydney",
    });
    expect(node.parentOrganization).toEqual({ "@id": `${SITE}/#organization` });
  });

  it("names the logo once and points the organisation's image at it", () => {
    const node = organization({
      site: SITE,
      name: "Org",
      logo: `${SITE}/l.png`,
    });
    expect(node.logo).toMatchObject({
      "@type": "ImageObject",
      "@id": `${SITE}/#logo`,
      url: `${SITE}/l.png`,
    });
    expect(node.image).toEqual({ "@id": `${SITE}/#logo` });
  });
});

describe("composeTitle", () => {
  it("ends a record's own title with the site name", () => {
    expect(composeTitle({ title: "Services", siteName: "Example" })).toBe(
      "Services | Example",
    );
  });

  it("uses an SEO title exactly as written", () => {
    expect(
      composeTitle({
        seoTitle: "Our services",
        title: "R",
        siteName: "Example",
      }),
    ).toBe("Our services");
  });

  it("does not repeat the site name, and pages a listing", () => {
    expect(composeTitle({ title: "Example", siteName: "Example" })).toBe(
      "Example",
    );
    expect(
      composeTitle({ title: "News", siteName: "Example", suffix: "Page 2" }),
    ).toBe("News – Page 2 | Example");
  });
});

describe("pickDescription", () => {
  it("takes the first value with words in it", () => {
    expect(pickDescription([null, "  ", "Second\n line"])).toBe("Second line");
    expect(pickDescription([])).toBeUndefined();
  });

  it("shortens at a word", () => {
    const text = `${"word ".repeat(50)}end`;
    const out = pickDescription([text], 40) ?? "";
    expect(out.length).toBeLessThanOrEqual(40);
    expect(out.endsWith("word…")).toBe(true);
  });
});

describe("lexicalPlainText", () => {
  it("reads paragraphs as one line of words", () => {
    const value = {
      root: {
        type: "root",
        children: [
          { type: "paragraph", children: [{ type: "text", text: "One." }] },
          {
            type: "paragraph",
            children: [
              { type: "text", text: "Two" },
              { type: "linebreak" },
              { type: "link", children: [{ type: "text", text: "three." }] },
            ],
          },
        ],
      },
    };
    expect(lexicalPlainText(value)).toBe("One. Two three.");
    expect(lexicalPlainText(null)).toBeNull();
    expect(
      lexicalPlainText({ root: { type: "root", children: [] } }),
    ).toBeNull();
  });
});

describe("opening hours", () => {
  it("reads ranges, lists and single days", () => {
    expect(parseDays("Mon–Fri")).toEqual([
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
    ]);
    expect(parseDays("Saturday & Sunday")).toEqual(["Saturday", "Sunday"]);
    expect(parseDays("Public holidays")).toBeNull();
  });

  it("reads times only when they are certain", () => {
    expect(parseTime("8:30am")).toBe("08:30");
    expect(parseTime("12pm")).toBe("12:00");
    expect(parseTime("12am")).toBe("00:00");
    expect(parseTime("17:00")).toBe("17:00");
    expect(parseTime("8")).toBeNull();
  });

  it("gives a row or nothing", () => {
    expect(parseOpeningHours("Mon - Fri", "8:30am – 5pm")).toEqual({
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      opens: "08:30",
      closes: "17:00",
    });
    expect(parseOpeningHours("Sat", "Closed")).toBeNull();
    expect(parseOpeningHours("By appointment", "9am – 5pm")).toBeNull();
  });
});
