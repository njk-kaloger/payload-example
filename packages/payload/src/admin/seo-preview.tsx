"use client";

import {
  useConfig,
  useField,
  useFormFields,
  useLivePreviewContext,
} from "@payloadcms/ui";
import { useEffect, useState } from "react";

import type { SeoPreviewProps } from "../fields/seo";
import {
  composeTitle,
  lexicalPlainText,
  pickDescription,
  plainText,
} from "../seo/text";
import { useOrigin } from "./use-origin";

/*
 * The Search and sharing tab's previews, worked out from the form as it is being edited:
 *
 * - **The Google result**: the title, the address as Google writes it and the description, with
 *   the title cut where Google cuts it (by width, about 600px) and the description at two lines.
 * - **The social card**: the sharing image, the domain, the title and the description, as
 *   Facebook, LinkedIn and messaging apps draw a link.
 * - **The structured data on the published page**: the `application/ld+json` the live page
 *   actually carries, summarised and in full, with links to Google's and schema.org's
 *   checkers. Read from the published page rather than worked out here, so it is the truth, and
 *   fetched without cookies so an editor's draft mode cannot show a draft instead.
 *
 * Title and description follow the site's own rules (`composeTitle`, `pickDescription` in
 * `@repo/payload/seo`) and the same fallbacks, so what is shown is what is published. The site's
 * name and defaults come from the settings global's `siteSeoField`.
 */

type Media = { url?: string | null; alt?: string | null };
type SiteSeo = {
  siteName?: string | null;
  defaultDescription?: string | null;
  defaultImage?: Media | number | string | null;
};

const textOf = (value: unknown): string | null =>
  typeof value === "string"
    ? plainText(value) || null
    : value && typeof value === "object" && "root" in value
      ? lexicalPlainText(value)
      : null;

const idOf = (value: unknown): number | string | null =>
  value && typeof value === "object" && "id" in value
    ? (value as { id: number | string }).id
    : typeof value === "number" || typeof value === "string"
      ? value || null
      : null;

const mediaUrl = (value: unknown): string | null =>
  value && typeof value === "object" && "url" in value
    ? ((value as Media).url ?? null)
    : null;

function useApi() {
  const { config } = useConfig();
  return `${config.serverURL}${config.routes.api}`;
}

function useSiteSeo(site: SeoPreviewProps["site"]): SiteSeo | null {
  const api = useApi();
  const [value, setValue] = useState<SiteSeo | null>(null);
  const global = site?.global;
  const field = site?.field;
  useEffect(() => {
    if (!global || !field) return;
    const controller = new AbortController();
    fetch(`${api}/globals/${global}?depth=1`, {
      credentials: "include",
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => setValue((body?.[field] as SiteSeo) ?? null))
      .catch(() => {});
    return () => controller.abort();
  }, [api, global, field]);
  return value;
}

/** An upload's address, fetching it when the form holds only its id. */
function useMediaUrl(media: string, value: unknown): string | null {
  const api = useApi();
  const id = idOf(value);
  const inline = mediaUrl(value);
  const [fetched, setFetched] = useState<{ id: string; url: string | null }>();
  useEffect(() => {
    if (inline || id === null) return;
    const controller = new AbortController();
    fetch(`${api}/${media}/${id}?depth=0`, {
      credentials: "include",
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((body) =>
        setFetched({ id: String(id), url: (body?.url as string) ?? null }),
      )
      .catch(() => {});
    return () => controller.abort();
  }, [api, media, id, inline]);
  if (inline) return inline;
  return fetched && id !== null && fetched.id === String(id)
    ? fetched.url
    : null;
}

function usePagePath(source: SeoPreviewProps["path"]): string | null {
  const fieldPath = "field" in source ? source.field : "";
  const stored = useFormFields(([fields]) =>
    fieldPath ? fields[fieldPath]?.value : undefined,
  );
  const { previewURL } = useLivePreviewContext();
  if ("fixed" in source) return source.fixed;
  if ("field" in source) return typeof stored === "string" ? stored : null;
  if (!previewURL) return null;
  try {
    const path = new URL(previewURL, "http://x").searchParams.get("path");
    return path === null ? null : path.replace(/^\/+/, "");
  } catch {
    return null;
  }
}

export function SeoPreview({
  titleFrom,
  descriptionFrom,
  imageFrom,
  path: pathSource,
  site,
  siteName: fallbackSiteName,
  media,
}: SeoPreviewProps) {
  const values = useFormFields(([fields]) => {
    // A field hidden by its condition is not on the page, so it is not a fallback either.
    const shown = (name: string) =>
      fields[name]?.passesCondition === false ? undefined : fields[name]?.value;
    return {
      title: shown(titleFrom),
      seoTitle: shown("seo.title"),
      seoDescription: shown("seo.description"),
      seoImage: shown("seo.image"),
      noIndex: shown("seo.noIndex"),
      descriptions: descriptionFrom.map(shown),
      images: imageFrom.map(shown),
    };
  });
  const siteSeo = useSiteSeo(site);
  const path = usePagePath(pathSource);
  const origin = useOrigin();

  const siteName = siteSeo?.siteName?.trim() || fallbackSiteName;
  const title = composeTitle({
    seoTitle: textOf(values.seoTitle),
    title: textOf(values.title),
    siteName,
  });
  const description = pickDescription([
    textOf(values.seoDescription),
    ...values.descriptions.map(textOf),
    siteSeo?.defaultDescription,
  ]);
  const chosenImage =
    [values.seoImage, ...values.images].find((value) => idOf(value) !== null) ??
    siteSeo?.defaultImage;
  const image = useMediaUrl(media, chosenImage);

  const url = path === null ? null : `${origin}/${path}`;
  const host = origin.replace(/^https?:\/\//, "");
  const crumbs = (path ?? "").split("/").filter(Boolean);

  return (
    <div className="seo-preview">
      {values.noIndex ? (
        <p className="seo-preview__notice">
          Hidden from search engines: this page will not be listed in results.
          It can still be shared, so the card below still applies.
        </p>
      ) : null}

      <section className="seo-preview__panel" aria-labelledby="seo-google">
        <h3 className="seo-preview__heading" id="seo-google">
          In Google
        </h3>
        <div className="seo-preview__google">
          <p className="seo-preview__google-site">
            <span className="seo-preview__google-name">{siteName}</span>
            <span className="seo-preview__google-url">
              {host}
              {crumbs.map((crumb) => ` › ${crumb}`)}
            </span>
          </p>
          <p className="seo-preview__google-title">{title}</p>
          <p className="seo-preview__google-description">
            {description ?? (
              <span className="seo-preview__missing">
                No description: Google will pick words from the page.
              </span>
            )}
          </p>
        </div>
      </section>

      <section className="seo-preview__panel" aria-labelledby="seo-card">
        <h3 className="seo-preview__heading" id="seo-card">
          When shared
        </h3>
        <div className="seo-preview__card">
          <div className="seo-preview__card-image">
            {image ? (
              // biome-ignore lint/performance/noImgElement: an admin preview of an upload, not a page image.
              <img alt="" src={image} />
            ) : (
              <span className="seo-preview__missing">No sharing image</span>
            )}
          </div>
          <div className="seo-preview__card-text">
            <p className="seo-preview__card-host">{host}</p>
            <p className="seo-preview__card-title">{title}</p>
            {description ? (
              <p className="seo-preview__card-description">{description}</p>
            ) : null}
          </div>
        </div>
      </section>

      {url ? <StructuredData path={path ?? ""} url={url} /> : null}
    </div>
  );
}

type Found =
  | { status: "loading" }
  | { status: "unpublished"; key: string }
  | { status: "failed"; key: string }
  | {
      status: "loaded";
      key: string;
      nodes: Record<string, unknown>[];
      raw: unknown[];
    };

const typesOf = (node: Record<string, unknown>) =>
  ([] as unknown[]).concat(node["@type"] ?? []).map(String);

function summarise(node: Record<string, unknown>): string {
  const types = typesOf(node).join(" and ");
  const name = node.name ?? node.headline;
  const count = (key: string) =>
    Array.isArray(node[key]) ? (node[key] as unknown[]).length : 0;
  if (typesOf(node).includes("BreadcrumbList")) {
    return `${types}: ${count("itemListElement")} steps`;
  }
  if (typesOf(node).includes("FAQPage") && Array.isArray(node.mainEntity)) {
    return `${types}: ${count("mainEntity")} questions`;
  }
  if (typesOf(node).includes("ItemList")) {
    return `${types}: ${count("itemListElement")} items`;
  }
  return typeof name === "string" ? `${types}: ${name}` : types;
}

function StructuredData({ path, url }: { path: string; url: string }) {
  const [result, setResult] = useState<Found>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  // A result for an earlier path or attempt is still loading as far as this one is concerned.
  const key = `${path}|${attempt}`;
  const found: Found =
    "key" in result && result.key === key ? result : { status: "loading" };

  useEffect(() => {
    const [target] = key.split("|");
    const controller = new AbortController();
    fetch(`/${target}`, { credentials: "omit", signal: controller.signal })
      .then(async (response) => {
        if (response.status === 404) {
          return setResult({ status: "unpublished", key });
        }
        if (!response.ok) throw new Error(String(response.status));
        const html = await response.text();
        const doc = new DOMParser().parseFromString(html, "text/html");
        const raw = [
          ...doc.querySelectorAll('script[type="application/ld+json"]'),
        ].map((script) => JSON.parse(script.textContent ?? "null") as unknown);
        const nodes = raw.flatMap((item) => {
          if (!item || typeof item !== "object") return [];
          const graph = (item as { "@graph"?: unknown })["@graph"];
          return (Array.isArray(graph) ? graph : [item]) as Record<
            string,
            unknown
          >[];
        });
        setResult({ status: "loaded", key, nodes, raw });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ status: "failed", key });
      });
    return () => controller.abort();
  }, [key]);

  return (
    <section className="seo-preview__panel" aria-labelledby="seo-data">
      <h3 className="seo-preview__heading" id="seo-data">
        Structured data on the published page
      </h3>
      <p className="field-description">
        What the page tells search engines about itself, in schema.org terms. It
        is worked out from the page's content, so there is nothing to fill in;
        it changes when you publish.
      </p>
      {found.status === "loading" ? (
        <p className="field-description">Reading the published page…</p>
      ) : found.status === "unpublished" ? (
        <p className="field-description">
          Not published yet. It appears once the page is.
        </p>
      ) : found.status === "failed" ? (
        <p className="field-description">Could not read the published page.</p>
      ) : found.nodes.length === 0 ? (
        <p className="field-description">The page carries none.</p>
      ) : (
        <>
          <ul className="seo-preview__types">
            {found.nodes.map((node, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: read once per check and never reordered; a video or place has no @id.
              <li key={`${String(node["@id"] ?? "")}-${index}`}>
                {summarise(node)}
              </li>
            ))}
          </ul>
          <details className="seo-preview__raw">
            <summary>Show the data</summary>
            <pre>{JSON.stringify(found.raw, null, 2)}</pre>
          </details>
        </>
      )}
      <p className="seo-preview__actions">
        <button
          className="seo-preview__button"
          onClick={() => setAttempt((n) => n + 1)}
          type="button"
        >
          Check again
        </button>
        <a
          href={`https://search.google.com/test/rich-results?url=${encodeURIComponent(url)}`}
          rel="noreferrer"
          target="_blank"
        >
          Google's Rich Results Test
        </a>
        <a
          href={`https://validator.schema.org/#url=${encodeURIComponent(url)}`}
          rel="noreferrer"
          target="_blank"
        >
          Schema.org validator
        </a>
      </p>
      <p className="field-description">
        The two checkers fetch the page themselves, so they only work on the
        live site.
      </p>
    </section>
  );
}

/**
 * The length of a title or description as it is typed, against what Google shows: shown under
 * the field by `seoField`.
 */
export function SeoLength({
  ideal,
  max,
  min,
}: {
  ideal: number;
  max: number;
  min?: number;
}) {
  const { value } = useField<string>();
  const length = plainText(value).length;
  if (length === 0) return null;
  const state =
    length > max
      ? "over"
      : length > ideal
        ? "long"
        : min && length < min
          ? "short"
          : "good";
  const words = {
    over: `${length} characters: Google will cut it after about ${ideal}.`,
    long: `${length} characters: Google may cut it after about ${ideal}.`,
    short: `${length} characters: a little short. Aim for ${min} to ${ideal}.`,
    good: `${length} of about ${ideal} characters.`,
  }[state];
  return <p className={`seo-length seo-length--${state}`}>{words}</p>;
}
