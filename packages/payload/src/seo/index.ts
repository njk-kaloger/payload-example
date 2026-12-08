/*
 * Search and sharing: structured data (`json-ld`), the words a page gives search engines
 * (`text`), the rules for `/robots.txt` (`robots`), the rows of `/sitemap.xml` (`sitemap`) and
 * `/llms.txt` (`llms`). From `./seo/json-ld-script`, the component that puts a graph in the
 * page. The admin half — the Search and sharing tab and its previews, and the site-wide
 * settings — is `seoTab`, `withSeoTab`, `siteSeoField` and `llmsTxtField` in
 * `@repo/payload/fields`.
 */
export * from "./json-ld";
export * from "./llms";
export * from "./robots";
export * from "./sitemap";
export * from "./text";
