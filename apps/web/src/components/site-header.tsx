import Link from "next/link";

import { SiteLogo } from "@/components/site-logo";

export function SiteHeader() {
  return (
    <header className="border-b border-border">
      <div className="container mx-auto flex items-center justify-between px-4 py-3 sm:py-4">
        <Link
          href="/"
          aria-label="Example, home"
          className="rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
        >
          <SiteLogo />
        </Link>
        <Link
          href="/admin"
          className="text-sm text-gray-600 hover:text-gray-900 hover:underline"
        >
          Admin
        </Link>
      </div>
    </header>
  );
}
