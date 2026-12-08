import {
  LivePreviewListener,
  PreviewAdminBar,
} from "@repo/payload/preview/client";
import type { Metadata, Viewport } from "next";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { isPreviewing } from "@/lib/cms";
import { SITE_INDEXABLE, SITE_URL } from "@/lib/site-url";
import "./globals.css";

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export const metadata: Metadata = {
  // Makes every canonical and sharing-image address absolute.
  metadataBase: new URL(SITE_URL),
  title: { default: "Payload example", template: "%s | Example" },
  description: "A small example site built with Payload CMS and Next.js.",
  // Off the live deployment every page is noindex, as well as disallowed in robots.txt.
  ...(SITE_INDEXABLE ? {} : { robots: { index: false, follow: false } }),
};

// Every published write clears every route (`clearCacheOnWrite` in payload.config.ts);
// this only bounds how stale a page can get if a clear is ever missed.
export const revalidate = 60;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const previewing = await isPreviewing();
  return (
    <html lang="en">
      <body>
        {/* Draft mode only: the bar that says so, and the listener that refreshes on save. */}
        {previewing ? (
          <>
            <PreviewAdminBar />
            <LivePreviewListener />
          </>
        ) : null}
        <SiteHeader />
        <main
          id="main-content"
          className="container mx-auto flex-1 px-4 py-8 sm:py-12"
        >
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
