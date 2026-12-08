import { serializeJsonLd } from "./json-ld";

/*
 * A schema.org graph as `<script type="application/ld+json">`, which is how Next's JSON-LD guide
 * says to emit it: a native script in the page, not `next/script`, and not in `metadata`. A
 * Server Component, so it adds no JavaScript to the page.
 */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: serialised by serializeJsonLd, which escapes `<`.
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
