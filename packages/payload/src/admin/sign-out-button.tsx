import { Link } from "@payloadcms/ui";
import type { ServerProps } from "payload";

/*
 * Payload's logout control, labelled. Payload draws it as an unlabelled icon at the foot of
 * the nav; signing out should not be a guess. Register it as
 * `admin.components.logout.Button`.
 */
export function SignOutButton({ payload }: ServerProps) {
  return (
    <Link
      className="nav__log-out"
      href={`${payload?.config.routes.admin}${payload?.config.admin.routes.logout}`}
      prefetch={false}
      tabIndex={0}
    >
      Sign out
    </Link>
  );
}
