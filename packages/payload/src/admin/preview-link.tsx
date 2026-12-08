"use client";

import { Button, useFormFields } from "@payloadcms/ui";

import { previewUrl } from "../preview/paths";

/*
 * A link that previews an address worked out from the document's stored path: the document's
 * own path with `suffix` on the end. For a page that owns a second address with no record of
 * its own — a form page's thank-you page — which the Preview button, holding one address per
 * document, cannot reach.
 *
 * It reads the path from the form, which holds the value last saved, so an unsaved document
 * has none to preview yet and says so.
 */

export type PreviewLinkProps = {
  /** The button's words. */
  label: string;
  /** Appended to the stored path: `thank-you` previews `{path}/thank-you`. */
  suffix: string;
  /** The field holding the stored path. Defaults to `path`. */
  pathField?: string;
  /** Shown before the document has a path. */
  unsavedNote?: string;
};

export function PreviewLink({
  label,
  suffix,
  pathField = "path",
  unsavedNote = "Save first to preview it.",
}: PreviewLinkProps) {
  const path = useFormFields(([fields]) => fields[pathField]?.value);
  const url =
    typeof path === "string" && path
      ? previewUrl(`${path.replace(/\/+$/, "")}/${suffix}`)
      : null;

  if (!url) return <p className="field-description">{unsavedNote}</p>;
  return (
    <Button buttonStyle="secondary" el="anchor" newTab size="small" url={url}>
      {label}
    </Button>
  );
}
