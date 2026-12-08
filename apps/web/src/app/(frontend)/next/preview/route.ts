import { createPreviewRoute } from "@repo/payload/preview/routes";

import { signedInRequest } from "@/lib/cms";

/*
 * `GET /next/preview?path=/somewhere`: what the admin's Preview button and live preview frame
 * open. Turns on draft mode for a signed-in editor and redirects; anyone else gets a 404.
 */
export const GET = createPreviewRoute({ signedInRequest });
