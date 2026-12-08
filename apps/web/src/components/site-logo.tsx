import type { SVGProps } from "react";

/*
 * A placeholder mark: a rounded square with a smaller one inside, in `currentColor` with the
 * inner square in the page's background. Replace it with a real logo. The same mark is the
 * favicon (app/icon.svg) and the admin's (admin/graphics.tsx).
 */
export function SiteMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      aria-hidden
      {...props}
    >
      <rect width="32" height="32" rx="7" fill="currentColor" />
      <rect x="9" y="9" width="14" height="14" rx="3" fill="#ffffff" />
    </svg>
  );
}

/** The mark and the site's name, for the header. */
export function SiteLogo({ name = "Example" }: { name?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-lg font-semibold text-gray-900">
      <SiteMark className="size-7 text-blue-700" />
      {name}
    </span>
  );
}
