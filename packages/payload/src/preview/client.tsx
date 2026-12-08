"use client";

import { PayloadAdminBar } from "@payloadcms/admin-bar";
import { RefreshRouteOnSave } from "@payloadcms/live-preview-react";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";

import { EXIT_PREVIEW_ROUTE } from "./paths";

/*
 * The frontend half of live preview, rendered only in draft mode.
 *
 * Both listen to and talk to the page's own origin, never a configured `serverURL`: the admin
 * and the site are one Next app, and a deployment can answer on more than one origin (a
 * preview URL and its alias), so a configured one is wrong on all but one of them.
 */

const subscribeToNothing = () => () => {};

/** The page's own origin in the browser, or null while rendering on the server. */
export const usePageOrigin = (): null | string =>
  useSyncExternalStore(
    subscribeToNothing,
    () => window.location.origin,
    () => null,
  );

/**
 * Re-renders the route when the admin reports a save — Payload's `RefreshRouteOnSave` with
 * Next's `router.refresh`, so the server components re-read the draft. Renders nothing.
 */
export function LivePreviewListener() {
  const router = useRouter();
  const origin = usePageOrigin();
  if (!origin) return null;
  return <RefreshRouteOnSave refresh={router.refresh} serverURL={origin} />;
}

/** The bar has no switch for these parts, but merges each one's style over its own. */
const HIDDEN = { style: { display: "none" } };

/*
 * The bar is `position: fixed` by default, so it covered the top of the page — the first
 * thing an editor previewing an announcement wants to see. Sticky keeps it at the top while
 * scrolling and pushes the page down by its own height. Render it first in `<body>`.
 */
const IN_FLOW = { position: "sticky", top: 0 } as const;

/**
 * Payload's admin bar across the top of a page in draft mode: "Preview mode", a link to edit
 * the document, and a control that leaves draft mode. Create, the user and sign-out are
 * hidden — a preview is for checking one document, not for running the admin. Render it first
 * in `<body>`: it sits in the page's flow, sticky at the top.
 *
 * Leaving draft mode POSTs to `EXIT_PREVIEW_ROUTE` and then refreshes, so the page shows its
 * published version — or the page-not-found page, if it was never published.
 */
export function PreviewAdminBar({
  collectionSlug,
  id,
}: {
  collectionSlug?: string;
  id?: number | string;
}) {
  const router = useRouter();
  const origin = usePageOrigin();
  if (!origin) return null;

  const exitPreview = async () => {
    try {
      const response = await fetch(EXIT_PREVIEW_ROUTE, { method: "POST" });
      // Stays put, bar and all, unless draft mode is confirmed off.
      if (!response.ok) return;
    } catch {
      return;
    }
    router.refresh();
  };

  return (
    <PayloadAdminBar
      cmsURL={origin}
      collectionSlug={collectionSlug}
      createProps={HIDDEN}
      id={id === undefined ? undefined : String(id)}
      logo={<span>Preview mode</span>}
      logoutProps={HIDDEN}
      onPreviewExit={() => void exitPreview()}
      preview
      style={IN_FLOW}
      userProps={HIDDEN}
    />
  );
}
