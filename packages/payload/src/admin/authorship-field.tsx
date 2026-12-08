"use client";

import { useConfig, useField } from "@payloadcms/ui";
import type { RelationshipFieldClientComponent } from "payload";
import { useEffect, useState } from "react";

/*
 * `createdBy` or `updatedBy` (`authorshipFields`) as a line of sidebar text — "Last saved by
 * alex@example.com" — rather than a disabled relationship select, which reads as a control
 * someone forgot to unlock. The field is a relationship, so the user's title is fetched once.
 *
 * The title is the user collection's `useAsTitle` (the email, unless the host chose a name
 * field). A record saved only by scripts has no author, and the line is left out.
 */

type Related = number | string | { id: number | string } | null | undefined;

const idOf = (value: Related) =>
  value === null || value === undefined
    ? null
    : typeof value === "object"
      ? value.id
      : value;

export const AuthorshipField: RelationshipFieldClientComponent = ({
  field,
  path,
}) => {
  const { value } = useField<Related>({ path });
  const { config, getEntityConfig } = useConfig();
  const id = idOf(value);
  const relationTo = Array.isArray(field.relationTo)
    ? field.relationTo[0]
    : field.relationTo;
  const [title, setTitle] = useState<null | string>(null);

  useEffect(() => {
    if (id === null || !relationTo) return;
    const useAsTitle =
      getEntityConfig({ collectionSlug: relationTo })?.admin?.useAsTitle ??
      "id";
    const controller = new AbortController();
    const url = `${config.serverURL}${config.routes.api}/${relationTo}/${id}?depth=0`;
    fetch(url, { credentials: "include", signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((user: Record<string, unknown> | null) => {
        const named = user?.[useAsTitle];
        setTitle(typeof named === "string" ? named : String(id));
      })
      .catch(() => {
        // Aborted, or the reader may not see users: fall back to the id.
        if (!controller.signal.aborted) setTitle(String(id));
      });
    return () => controller.abort();
  }, [config.routes.api, config.serverURL, getEntityConfig, id, relationTo]);

  if (id === null) return null;

  const label = typeof field.label === "string" ? field.label : field.name;
  return (
    <div className="field-type">
      {label} {title ?? "…"}
    </div>
  );
};
