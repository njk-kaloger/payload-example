import { JsonLd } from "@repo/payload/seo/json-ld-script";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { MediaImage } from "@/components/media-image";
import { RichText } from "@/components/rich-text";
import { allPagePaths, findPageByPath } from "@/lib/cms";
import { mediaOf, pageMetadata, pageStructuredData } from "@/lib/seo";

/*
 * Every CMS page, matched on its stored `path` (one indexed lookup, however deep the page
 * sits). `/` is the home page, so this is a required catch-all, not an optional one.
 */

export async function generateStaticParams() {
  // A build with no database still succeeds; the pages then render on demand.
  try {
    return (await allPagePaths()).map((path) => ({ slug: path.split("/") }));
  } catch (error) {
    console.warn(
      "[cms] Could not reach the database during generateStaticParams.",
      error,
    );
    return [];
  }
}

export async function generateMetadata({
  params,
}: PageProps<"/[...slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = await findPageByPath(slug.join("/"));
  return page ? pageMetadata(page) : {};
}

export default async function CmsPage({ params }: PageProps<"/[...slug]">) {
  const { slug } = await params;
  const page = await findPageByPath(slug.join("/"));
  if (!page) notFound();

  const parent = typeof page.parent === "object" ? page.parent : null;
  const image = mediaOf(page.image);

  return (
    <article className="flex flex-col gap-6">
      <JsonLd data={await pageStructuredData(page)} />
      {parent?.path ? (
        <nav aria-label="Breadcrumb">
          <Link
            href={`/${parent.path}`}
            className="text-sm text-blue-700 hover:underline"
          >
            {parent.title}
          </Link>
        </nav>
      ) : null}
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-bold sm:text-4xl">{page.title}</h1>
        {page.summary ? (
          <p className="max-w-prose text-lg text-gray-600">{page.summary}</p>
        ) : null}
      </header>
      {image ? (
        <MediaImage
          media={image}
          sizes="(min-width: 1400px) 1336px, 100vw"
          className="max-h-[28rem] rounded-lg object-cover"
          priority
        />
      ) : null}
      <RichText data={page.content} />
    </article>
  );
}
