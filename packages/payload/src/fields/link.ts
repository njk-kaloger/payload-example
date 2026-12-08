import type { CollectionSlug, Field, GroupField } from "payload";

/*
 * One link shape for every "point at something" field in a CMS: a group holding a
 * `linkType` radio and one destination field per type.
 *
 * - `internal`: a polymorphic relationship to any of the host's linkable collections, stored as
 *   `{ relationTo, value }`, so one field can point at a page or a category.
 * - `external`: a URL.
 * - `file`: an upload to download.
 * - `anchor`: somewhere on the current page.
 *
 * Payload discriminates inside the field, so no collection of "external link" records exists
 * only to be pointed at — which is how a CMS that models links as record references (DatoCMS)
 * has to do it.
 *
 * ## Conditional `required` is enforced on the server
 *
 * A field whose `condition` is false is not validated, so `required` on each destination is
 * safe and an editor cannot save an external link with no URL. Verified on Payload 3.94.
 *
 * ## There is no `newTab`
 *
 * Whether a link opens a new tab is the renderer's decision, made from the href: an external
 * URL opens away from the site. A checkbox would be a second source of truth for the same
 * decision, and the two would eventually disagree.
 *
 * ## Binding it
 *
 * The host names its linkable collections once and exports the result, so every link field
 * in the app reads the same list:
 *
 *     export const linkField = createLinkField({ collections: ["pages", "articles"] });
 */

export type LinkFieldOptions = {
  /** Field name. Defaults to `link`. */
  name?: string;
  /** Include a `label` text field for the visible link text — a button needs one, a tile whose label comes from elsewhere does not. */
  withLabel?: boolean;
  /** Whether a destination must be chosen. Defaults to false. */
  required?: boolean;
  /** Shown under the group in the admin. */
  description?: string;
};

export type LinkFieldBinding = {
  /** What an internal link may point at. Adding a collection makes it linkable in every link field at once. */
  collections: readonly CollectionSlug[];
  /** The upload collection a file link points at. Defaults to `media`. */
  media?: CollectionSlug;
};

/** The link field builder for one host: `createLinkField({ collections })(options)`. */
export function createLinkField({
  collections,
  media = "media" as CollectionSlug,
}: LinkFieldBinding) {
  return function linkField({
    name = "link",
    withLabel = false,
    required = false,
    description,
  }: LinkFieldOptions = {}): GroupField {
    const labelField: Field[] = withLabel
      ? [
          {
            name: "label",
            type: "text",
            required,
            admin: {
              description:
                "The visible link text. Must make sense read on its own — WCAG 2.4.4 — so avoid 'Read more' and 'Click here'.",
            },
          },
        ]
      : [];

    return {
      name,
      type: "group",
      admin: description ? { description } : undefined,
      fields: [
        ...labelField,
        {
          name: "linkType",
          type: "radio",
          required: true,
          defaultValue: "internal",
          options: [
            { label: "A page on this site", value: "internal" },
            { label: "An external URL", value: "external" },
            { label: "A file to download", value: "file" },
            { label: "Somewhere on this page", value: "anchor" },
          ],
        },
        {
          name: "reference",
          type: "relationship",
          // An array makes this polymorphic: the stored value is { relationTo, value }.
          relationTo: [...collections],
          required,
          admin: {
            condition: (_data, siblingData) =>
              siblingData?.linkType === "internal",
          },
        },
        {
          name: "url",
          type: "text",
          required,
          admin: {
            condition: (_data, siblingData) =>
              siblingData?.linkType === "external",
            description: "Include the scheme — https://…",
          },
        },
        {
          name: "file",
          type: "upload",
          relationTo: media,
          required,
          admin: {
            condition: (_data, siblingData) => siblingData?.linkType === "file",
          },
        },
        {
          name: "anchor",
          type: "text",
          /*
           * Required for an in-page link, optional as a suffix on any other kind. `required`
           * cannot be a function, so the rule is validation — which is where it belongs, since
           * it is a relationship between two fields rather than a property of this one.
           */
          validate: validateAnchor,
          admin: {
            description:
              "The id to jump to, without the #. On its own for an in-page link, or as a suffix on any other kind.",
          },
        },
      ],
    };
  };
}

/**
 * An in-page link needs an anchor; any other kind may leave it empty. Payload's
 * `ValidateOptions` is far wider than this; naming only the property used keeps the
 * annotation honest and still type-checks contravariantly.
 */
export function validateAnchor(
  value: string | null | undefined,
  { siblingData }: { siblingData?: { linkType?: string } },
): string | true {
  if (siblingData?.linkType === "anchor" && !value) {
    return "An in-page link needs an anchor to jump to.";
  }
  return true;
}
