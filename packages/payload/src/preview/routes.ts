import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import type { PayloadRequest } from "payload";
import { getSafeRedirect } from "payload/shared";

/*
 * The draft-mode routes, as handlers for the host to export from
 * `app/(frontend)/next/preview/route.ts` and `…/next/exit-preview/route.ts`. Payload's website
 * template, changed:
 *
 * - **No preview secret.** Being signed in to the admin is the only gate. A secret in a URL
 *   is shared by everyone who has seen one; a session is per person and expires.
 * - **A refusal answers 404**, so the route says nothing about whether a page exists.
 * - **Only a relative address is followed** (`getSafeRedirect`), so the route cannot be used
 *   to bounce a signed-in editor to another site.
 */

type SignedInRequest = (args: {
  headers: Headers;
}) => Promise<{ req: null | PayloadRequest }>;

const notFound = () => new Response(null, { status: 404 });

/**
 * `GET /next/preview?path=/somewhere`. `signedInRequest` is the host's binding from
 * `bindQueries` (`@repo/payload/hardening`).
 */
export function createPreviewRoute({
  signedInRequest,
}: {
  signedInRequest: SignedInRequest;
}) {
  return async function enterPreview(request: Request): Promise<Response> {
    const requested = new URL(request.url).searchParams.get("path");
    const path = getSafeRedirect({
      fallbackTo: "",
      redirectTo: requested ?? "",
    });
    if (path === "") return notFound();

    const draft = await draftMode();
    const { req } = await signedInRequest({ headers: request.headers });
    if (!req?.user) {
      draft.disable();
      return notFound();
    }

    draft.enable();
    // The id, never the email.
    req.payload.logger.info({
      msg: "Entered draft mode",
      path,
      userId: req.user.id,
    });
    redirect(path);
  };
}

/**
 * `POST /next/exit-preview`. POST, as Next's draft-mode guide advises for anything that changes
 * later requests, so a prefetch or a crawler following links cannot end it.
 */
export async function exitPreviewRoute(): Promise<Response> {
  (await draftMode()).disable();
  return new Response(null, { status: 204 });
}

/**
 * For the auth collection's `afterLogin` and `afterLogout`: a sign-in or sign-out ends draft
 * mode, so one person's preview never carries into the next person's session on a shared
 * browser. Outside a request (a script signing in) there is no draft mode to end.
 */
export async function endDraftMode(): Promise<void> {
  try {
    (await draftMode()).disable();
  } catch {
    // No request to end it on.
  }
}
