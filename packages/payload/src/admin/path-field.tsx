"use client";

import { CopyToClipboard, FieldLabel, useField } from "@payloadcms/ui";
import type { TextFieldClientComponent } from "payload";

import { useOrigin } from "./use-origin";

/*
 * The admin control for a record's read-only `path`: the value, plus a button that copies
 * the record's full public URL.
 *
 * ## Why it copies the URL and not the stored value
 *
 * `path` is stored without a leading slash (`about/our-team`) because that is
 * the shape `generateStaticParams` splits and the route joins. Pasting that anywhere is a
 * small chore. The admin and the site are the same Next app, so `window.location.origin`
 * IS the site origin by construction, and copying `${origin}/${path}` gives a link that
 * works when pasted into Slack, a ticket, or a browser.
 *
 * ## Why Payload's CopyToClipboard and not our own
 *
 * It already handles the clipboard API, the copied-state feedback and the tooltip, and it
 * is styled as part of the admin panel rather than as part of our site. A hand-rolled
 * button here would be a second implementation to keep in step with Payload's styling
 * across upgrades, for no behaviour we need.
 *
 * ## Why this is a client component
 *
 * `useField` subscribes to form state, so the path stays current when a slug or parent
 * edit recomputes it — the value updates on save without a reload. A server component
 * could render the stored value but would go stale the moment anything upstream changed.
 */
export const PathField: TextFieldClientComponent = ({ field, path }) => {
  const { value } = useField<string>({ path });

  /*
   * Absent on a record that has never been saved, and legitimately so — the path is
   * computed in a beforeChange hook, so a new document has none until it is created. There
   * is nothing to copy, so the button is not rendered rather than rendered inert.
   */
  const hasValue = typeof value === "string" && value.length > 0;

  // The origin is empty on the server and during hydration, so the button appears just after
  // hydrating rather than in the browser's first pass (which would not match the server's HTML).
  const origin = useOrigin();
  const url = hasValue && origin ? `${origin}/${value}` : undefined;

  return (
    <div className="field-type text">
      <FieldLabel label={field?.label} path={path} />
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "var(--base, 1rem)",
          minBlockSize: "2.5rem",
        }}
      >
        <code style={{ overflowWrap: "anywhere" }}>
          {hasValue ? `/${value}` : "—"}
        </code>
        {url ? (
          <CopyToClipboard
            value={url}
            defaultMessage="Copy URL"
            successMessage="Copied"
          />
        ) : null}
      </div>
      {field?.admin?.description ? (
        <div className="field-description">
          {String(field.admin.description)}
        </div>
      ) : null}
    </div>
  );
};
