import config from "@payload-config";
import { getPayload } from "payload";
import sharp from "sharp";

/*
 * Example content: an admin user if there is none, a sharing image, the site settings and a
 * small published page tree.
 *
 *   pnpm seed
 *
 * Idempotent: the image is matched by filename and each page by path, and updated or created.
 * Nothing is deleted.
 */

const payload = await getPayload({ config });

/* Lexical's saved shapes. */
const text = (value: string, format = 0) => ({
  type: "text",
  text: value,
  detail: 0,
  format,
  mode: "normal",
  style: "",
  version: 1,
});
const block = (type: string, children: unknown[], extra: object = {}) => ({
  type,
  children,
  direction: "ltr" as const,
  format: "" as const,
  indent: 0,
  version: 1,
  ...extra,
});
const p = (...children: unknown[]) =>
  block("paragraph", children, { textFormat: 0, textStyle: "" });
const h2 = (value: string) => block("heading", [text(value)], { tag: "h2" });
const ul = (...items: string[]) =>
  block(
    "list",
    items.map((item, index) =>
      block("listitem", [text(item)], { value: index + 1 }),
    ),
    { listType: "bullet", start: 1, tag: "ul" },
  );
const doc = (...children: unknown[]) => ({
  root: block("root", children) as never,
});

/* The first admin, for a fresh database only. Development credentials, printed on purpose. */
if ((await payload.count({ collection: "users" })).totalDocs === 0) {
  const email = "admin@example.com";
  const password = "changeme123";
  await payload.create({ collection: "users", data: { email, password } });
  console.log(`  created users/${email}  (password: ${password}, dev only)`);
}

/*
 * A 1200×630 sharing image drawn here rather than committed: the placeholder mark (a blue
 * rounded square) on a light grey ground. Rendered by sharp from SVG.
 */
const SHARE_FILENAME = "example-share.png";
const shareSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <rect width="1200" height="630" fill="#f3f4f6"/>
  <rect x="465" y="180" width="270" height="270" rx="60" fill="#1d4ed8"/>
  <rect x="541" y="256" width="118" height="118" rx="26" fill="#ffffff"/>
</svg>`;
const sharePng = await sharp(Buffer.from(shareSvg)).png().toBuffer();

const existingImage = (
  await payload.find({
    collection: "media",
    where: { filename: { equals: SHARE_FILENAME } },
    limit: 1,
    depth: 0,
  })
).docs[0];
const shareImage =
  existingImage ??
  (await payload.create({
    collection: "media",
    data: { alt: "A blue square logo on a light grey background" },
    file: {
      data: sharePng,
      mimetype: "image/png",
      name: SHARE_FILENAME,
      size: sharePng.length,
    },
  }));
console.log(`  ${existingImage ? "kept" : "created"} media/${SHARE_FILENAME}`);

await payload.updateGlobal({
  slug: "site-settings",
  data: {
    search: {
      siteName: "Example",
      defaultDescription: "An example site built with Payload CMS and Next.js.",
      defaultImage: shareImage.id,
      aiCrawlers: "search-only",
    },
  },
});
console.log("  updated site-settings");

type PageSeed = {
  title: string;
  slug: string;
  summary: string;
  content: ReturnType<typeof doc>;
  parentPath?: string;
  withImage?: boolean;
};

const pages: PageSeed[] = [
  {
    title: "About",
    slug: "about",
    summary: "Who we are and how this example is put together.",
    withImage: true,
    content: doc(
      p(
        text("This page comes from Payload. Edit it in the admin and press "),
        text("Save draft", 1),
        text(" to see it in live preview before you publish."),
      ),
      h2("What the shared package gives this site"),
      ul(
        "Hardening: no anonymous writes, Payload's own collections closed, no document locks",
        "Draft preview: a Preview button and live preview, gated on being signed in",
        "A page tree: each page's path built from its parent's",
        "Cache clearing: a published save refreshes the site straight away",
        "Search and sharing: a tab previewing the Google result, the sharing card and the structured data",
      ),
    ),
  },
  {
    title: "Our team",
    slug: "team",
    parentPath: "about",
    summary: "A child page, at /about/team.",
    content: doc(
      p(
        text("This page's parent is About, so its path is "),
        text("about/team", 16),
        text(". Move it under another page and the path follows."),
      ),
    ),
  },
  {
    title: "Services",
    slug: "services",
    summary: "What we offer.",
    content: doc(
      p(text("A short list of example services.")),
      ul("Service one", "Service two", "Service three"),
    ),
  },
  {
    title: "Contact",
    slug: "contact",
    summary: "How to get in touch.",
    content: doc(p(text("Email hello@example.com."))),
  },
];

for (const seed of pages) {
  const path = seed.parentPath ? `${seed.parentPath}/${seed.slug}` : seed.slug;
  const parent = seed.parentPath
    ? (
        await payload.find({
          collection: "pages",
          where: { path: { equals: seed.parentPath } },
          limit: 1,
          depth: 0,
        })
      ).docs[0]
    : undefined;

  const data = {
    title: seed.title,
    slug: seed.slug,
    summary: seed.summary,
    content: seed.content,
    parent: parent?.id ?? null,
    image: seed.withImage ? shareImage.id : null,
    _status: "published" as const,
  };

  const existing = (
    await payload.find({
      collection: "pages",
      where: { path: { equals: path } },
      limit: 1,
      depth: 0,
    })
  ).docs[0];

  if (existing) {
    await payload.update({ collection: "pages", id: existing.id, data });
    console.log(`  updated pages/${path}`);
  } else {
    await payload.create({ collection: "pages", data });
    console.log(`  created pages/${path}`);
  }
}

console.log("Seeded.");
process.exit(0);
