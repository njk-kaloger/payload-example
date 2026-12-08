/**
 * The address the site is served at, which makes canonicals, sharing images and structured
 * data absolute. Set `SITE_URL` per deployment.
 */
export const SITE_URL = process.env.SITE_URL || "http://localhost:3010";

/**
 * Whether search engines should list this deployment. Off unless `SITE_INDEXABLE=true`:
 * robots.txt then disallows everything and every page is `noindex`.
 */
export const SITE_INDEXABLE = process.env.SITE_INDEXABLE === "true";
