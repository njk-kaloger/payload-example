import type { LivePreviewConfig } from "payload";

/**
 * The live preview's device sizes, beside Payload's own "Responsive". A phone, a tablet and a
 * laptop: one of each layout most sites switch between.
 */
export const PREVIEW_BREAKPOINTS = [
  { name: "mobile", label: "Mobile", width: 375, height: 812 },
  { name: "tablet", label: "Tablet", width: 768, height: 1024 },
  { name: "desktop", label: "Desktop", width: 1440, height: 900 },
] satisfies NonNullable<LivePreviewConfig["breakpoints"]>;
