import { exitPreviewRoute } from "@repo/payload/preview/routes";

/* `POST /next/exit-preview`: the preview bar's Exit. POST, so no prefetch can end it. */
export const POST = exitPreviewRoute;
