import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocsShell } from "@/components/docs/DocsShell";
import { DOC_PAGES, getDocPageBySlug } from "@/lib/docsContent";
import { SITE_NAME, absoluteUrl, buildDocJsonLd } from "@/lib/seo";

interface DocSlugPageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams(): { slug: string }[] {
  return DOC_PAGES.map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({
  params,
}: DocSlugPageProps): Promise<Metadata> {
  const { slug } = await params;
  const page = getDocPageBySlug(slug);
  if (!page) {
    return { title: "Not Found | Kova Docs" };
  }

  const canonical = absoluteUrl(page.href);
  const fullTitle = `${page.title} | Kova Docs`;

  return {
    title: fullTitle,
    description: page.description,
    alternates: {
      canonical,
    },
    openGraph: {
      title: fullTitle,
      description: page.description,
      url: canonical,
      siteName: SITE_NAME,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description: page.description,
    },
  };
}

export default async function DocSlugPage({ params }: DocSlugPageProps) {
  const { slug } = await params;
  const page = getDocPageBySlug(slug);
  if (!page) {
    notFound();
  }

  const docJsonLd = JSON.stringify(
    buildDocJsonLd({
      title: page.title,
      description: page.description,
      href: page.href,
      groupLabel: page.groupLabel,
    })
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: docJsonLd }}
      />
      <DocsShell page={page} />
    </>
  );
}
