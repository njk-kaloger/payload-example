"use client";

import { Link, useConfig, useDocumentInfo } from "@payloadcms/ui";
import { useEffect, useState } from "react";

import {
  adminPathOf,
  type UsagePlace,
  type UsageResponse,
  WHERE_USED_ENDPOINT,
} from "../usage/types";

/*
 * "Where this table is used": every record and global whose blocks show this document, in its
 * sidebar, each a link to where that place is edited. Shown for one place too, and for none, so
 * an editor always knows what a save reaches. A place shown only in an unpublished draft is
 * marked.
 *
 * The list comes from the endpoint `whereUsedEndpoint` adds to the collection, fetched once when
 * the document opens. A link is an ordinary admin link, so leaving with unsaved changes asks
 * first, as any other admin link does.
 */

export type WhereUsedProps = {
  /** Heading over the list. */
  label: string;
  /** Under the heading. */
  description?: string;
  /** Shown when the document is used nowhere. */
  emptyNote?: string;
};

type State =
  | { status: "loading" }
  | { status: "failed" }
  | { status: "loaded"; places: UsagePlace[] };

export function WhereUsed({
  label,
  description,
  emptyNote = "Not used anywhere yet.",
}: WhereUsedProps) {
  const { id, collectionSlug } = useDocumentInfo();
  const { config } = useConfig();
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    if (id === undefined || id === null || !collectionSlug) return;
    const controller = new AbortController();
    const url = `${config.serverURL}${config.routes.api}/${collectionSlug}/${id}/${WHERE_USED_ENDPOINT}`;
    fetch(url, { credentials: "include", signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json() as Promise<UsageResponse>;
      })
      .then(({ places }) => setState({ status: "loaded", places }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: "failed" });
      });
    return () => controller.abort();
  }, [collectionSlug, config.routes.api, config.serverURL, id]);

  // A document not yet saved is used nowhere.
  if (id === undefined || id === null) return null;

  return (
    <div className="field-type where-used">
      <p className="where-used__label">{label}</p>
      {description ? <p className="field-description">{description}</p> : null}
      {state.status === "loading" ? (
        <p className="field-description">Looking…</p>
      ) : state.status === "failed" ? (
        <p className="field-description">Could not find where this is used.</p>
      ) : state.places.length === 0 ? (
        <p className="field-description">{emptyNote}</p>
      ) : (
        <ul className="where-used__places">
          {state.places.map((place) => (
            <li
              className="where-used__place"
              key={`${place.kind}|${place.slug}|${place.id ?? ""}`}
            >
              <Link href={adminPathOf(place, config.routes.admin)}>
                {place.title}
              </Link>
              {place.draft ? (
                <span className="where-used__draft"> · not published</span>
              ) : null}
              {place.detail ? (
                <span className="where-used__detail">{place.detail}</span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
