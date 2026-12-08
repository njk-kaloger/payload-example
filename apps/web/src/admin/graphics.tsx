import { SiteMark } from "@/components/site-logo";

/*
 * The placeholder mark wherever the admin draws a brand: the breadcrumb (`Icon`) and the
 * login screen (`Logo`). Named in payload.config.ts and resolved through the import map.
 */

export function AdminIcon() {
  return (
    <SiteMark
      style={{
        color: "var(--admin-accent)",
        inlineSize: "100%",
        blockSize: "100%",
      }}
    />
  );
}

export function AdminLogo() {
  return (
    <SiteMark
      style={{
        color: "var(--admin-accent)",
        inlineSize: "4rem",
        blockSize: "4rem",
      }}
    />
  );
}
