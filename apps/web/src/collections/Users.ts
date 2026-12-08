import { endDraftMode } from "@repo/payload/preview/routes";
import type { CollectionConfig } from "payload";

/**
 * Who signs in to the admin. `auth: true` adds email, password and sessions.
 *
 * Signing in or out ends draft mode, so one editor's preview never carries into the next
 * person's session on a shared browser.
 */
export const Users: CollectionConfig = {
  slug: "users",
  admin: { useAsTitle: "email" },
  auth: true,
  hooks: { afterLogin: [endDraftMode], afterLogout: [endDraftMode] },
  fields: [],
};
