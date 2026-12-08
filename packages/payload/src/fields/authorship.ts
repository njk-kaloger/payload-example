import type { CollectionSlug, Field, PayloadRequest } from "payload";

/*
 * Who created and who last changed a document.
 *
 * ## Payload does not record this
 *
 * Its version documents store `parent`, the `version` snapshot, `createdAt`, `updatedAt`
 * and `latest` — and **no user**. So even with versioning on you get what changed and when,
 * never who. The only place Payload ties a user to a document is `payload_locked_documents`,
 * which is edit-locking: transient, and deleted when the lock releases.
 *
 * ## Why fields rather than a separate audit table
 *
 * A version snapshot copies the document's own fields, so putting `updatedBy` on the
 * document means it is captured **inside every version** — per-revision authorship for free,
 * with no patching of Payload's version schema. An audit table alongside would have to be
 * joined back and would not survive a restore.
 */

/** Resolved through the host's import map; see `pathField` for why it is a package path. */
const AUTHORSHIP_FIELD = "@repo/payload/admin/authorship-field#AuthorshipField";

type AuthorshipArgs = {
  data: Record<string, unknown>;
  originalDoc?: Record<string, unknown> | null;
  req: PayloadRequest;
};

/** A relationship comes back as an id or a populated doc depending on `depth`. */
function idOf(value: unknown): number | string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "object") {
    const { id } = value as { id?: number | string };
    return id ?? null;
  }
  return value as number | string;
}

/**
 * `beforeChange` for collections and globals alike — both receive `{ data, originalDoc, req }`.
 *
 * **Writes nothing when there is no `req.user`.** That is not defensive padding: the local
 * API runs unauthenticated, which is how a seed script writes every record, and how any
 * migration or import will. Stamping a phantom user there would be worse than
 * leaving the field empty, and overwriting a real `updatedBy` with null on a scripted touch
 * would be worse still — so an unauthenticated write leaves both fields exactly as they were.
 */
export function trackAuthorship({ data, originalDoc, req }: AuthorshipArgs) {
  const userId = req.user?.id;
  if (!userId) return data;

  // Set once, on the first authenticated write that sees no existing value.
  const createdBy =
    idOf(originalDoc?.createdBy) ?? idOf(data.createdBy) ?? userId;

  return { ...data, createdBy, updatedBy: userId };
}

/**
 * `createdBy` and `updatedBy`, both read-only — an editable one would let anyone claim
 * someone else's edit, which defeats the point of recording it.
 *
 * Each is drawn by `AuthorshipField` (`@repo/payload/admin/authorship-field`) as a line of
 * sidebar text, "Last saved by alex@example.com", rather than as a disabled relationship
 * select. Register the hook with them: `hooks: { beforeChange: [trackAuthorship] }`.
 *
 * `users` is the auth collection's slug, `users` unless the config's `admin.user` says
 * otherwise.
 */
export function authorshipFields({
  users = "users" as CollectionSlug,
}: {
  users?: CollectionSlug;
} = {}): Field[] {
  return [
    {
      name: "createdBy",
      type: "relationship",
      relationTo: users,
      label: "Created by",
      admin: {
        readOnly: true,
        position: "sidebar",
        components: { Field: AUTHORSHIP_FIELD },
        description:
          "Set on the first authenticated save. Empty for seeded or imported records.",
      },
    },
    {
      name: "updatedBy",
      type: "relationship",
      relationTo: users,
      label: "Last saved by",
      admin: {
        readOnly: true,
        position: "sidebar",
        components: { Field: AUTHORSHIP_FIELD },
        description:
          "The last person to save. Captured inside each version too.",
      },
    },
  ];
}
