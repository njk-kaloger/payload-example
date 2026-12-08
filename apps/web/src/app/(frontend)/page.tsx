import Link from "next/link";
import { MediaImage } from "@/components/media-image";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { findTopLevelPages } from "@/lib/cms";
import { mediaOf } from "@/lib/seo";

export default async function HomePage() {
  const pages = await findTopLevelPages().catch((error: unknown) => {
    // Lets the home page render with no database, as during a build without one.
    console.warn("[cms] Could not read pages for the home page.", error);
    return [];
  });

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col items-center gap-4 text-center">
        <h1 className="text-3xl font-bold sm:text-4xl">Payload example</h1>
        <p className="max-w-prose text-gray-600">
          A small Payload CMS site built on the shared{" "}
          <code>@repo/payload</code> package. Pages are edited in the admin,
          with drafts, live preview and a Search and sharing tab.
        </p>
        <Link href="/admin" className={buttonVariants({ size: "lg" })}>
          Open the admin
        </Link>
      </section>

      <section aria-labelledby="pages-heading" className="flex flex-col gap-4">
        <h2 id="pages-heading" className="text-xl font-semibold">
          Pages
        </h2>
        {pages.length === 0 ? (
          <p className="text-gray-600">
            No published pages yet. Run <code>pnpm seed</code>, or add one in
            the admin.
          </p>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {pages.map((page) => {
              const image = mediaOf(page.image);
              return (
                <li key={page.id}>
                  <Card className="flex h-full flex-col overflow-hidden">
                    {image ? (
                      <MediaImage
                        media={image}
                        sizes="(min-width: 992px) 33vw, (min-width: 576px) 50vw, 100vw"
                        className="aspect-[1200/630] object-cover"
                      />
                    ) : null}
                    <CardHeader className="flex-1">
                      <CardTitle className="text-xl">{page.title}</CardTitle>
                      {page.summary ? (
                        <CardDescription>{page.summary}</CardDescription>
                      ) : null}
                    </CardHeader>
                    <CardFooter>
                      <Link
                        href={`/${page.path}`}
                        className={buttonVariants({
                          variant: "link",
                          className: "px-0",
                        })}
                      >
                        Read {page.title}
                      </Link>
                    </CardFooter>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
