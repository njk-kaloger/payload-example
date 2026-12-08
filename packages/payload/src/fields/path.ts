import type { TextField } from "payload";

/*
 * The read-only `path` field, for every collection that owns a URL: a record's full address
 * without its leading slash, `about/our-team`.
 *
 * This describes only how the path is shown — the value, and a button copying the full URL
 * (`PathField`). The value is written by a `beforeChange` hook: `parentPathHooks` for a tree
 * of pages, or the host's own formula for anything else.
 *
 * The component is named by package path, which Payload's import map writes as a plain
 * import, so it needs no file under the host's `importMap.baseDir`. Run
 * `payload generate:importmap` after adding the field to a config for the first time: a
 * reference missing from the map falls back to the default text input with no error.
 */
export function pathField(description: string): TextField {
  return {
    name: "path",
    type: "text",
    unique: true,
    index: true,
    admin: {
      readOnly: true,
      position: "sidebar",
      description,
      components: {
        Field: "@repo/payload/admin/path-field#PathField",
      },
    },
  };
}
