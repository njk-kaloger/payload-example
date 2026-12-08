"use client";

import { useSyncExternalStore } from "react";

/*
 * The admin's origin, which is the site's: the admin and the site are one Next app. Empty on
 * the server and during hydration, then the real origin.
 *
 * Read through `useSyncExternalStore` rather than `typeof window` in render, because the
 * latter renders one thing on the server and another in the browser's first pass — React's
 * hydration error #418, which the path field raised on every record with a path.
 */

const noSubscription = () => () => {};

export function useOrigin(): string {
  return useSyncExternalStore(
    noSubscription,
    () => window.location.origin,
    () => "",
  );
}
