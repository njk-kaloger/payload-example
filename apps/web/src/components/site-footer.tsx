export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="container mx-auto flex flex-col items-center justify-between gap-2 px-4 py-6 text-sm text-gray-600 sm:flex-row">
        <p>&copy; {new Date().getFullYear()} Example. All rights reserved.</p>
        <p>
          Built with{" "}
          <a
            href="https://payloadcms.com"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-gray-900"
          >
            Payload
          </a>{" "}
          and{" "}
          <a
            href="https://nextjs.org"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-gray-900"
          >
            Next.js
          </a>
        </p>
      </div>
    </footer>
  );
}
