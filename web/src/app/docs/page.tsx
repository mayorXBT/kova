import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocsShell } from "@/components/docs/DocsShell";
import { getDocPageBySlug } from "@/lib/docsContent";
import { SITE_NAME, absoluteUrl, buildDocJsonLd } from "@/lib/seo";

const introPage = getDocPageBySlug("introduction");

export const metadata: Metadata = {
  title: introPage ? `${introPage.title} | Kova Docs` : "Kova Docs",
  description:
    introPage?.description ??
    "Technical documentation for Kova confidential vaults on BNB Chain powered by Zama FHE and ERC-7984.",
  alternates: {
    canonical: absoluteUrl("/docs"),
  },
  openGraph: {
    title: introPage ? `${introPage.title} | Kova Docs` : "Kova Docs",
    description:
      introPage?.description ??
      "Technical documentation for Kova confidential vaults on BNB Chain powered by Zama FHE and ERC-7984.",
    url: absoluteUrl("/docs"),
    siteName: SITE_NAME,
    type: "article",
  },
  twitter: {
    card: "summary_large_image",
    title: introPage ? `${introPage.title} | Kova Docs` : "Kova Docs",
    description:
      introPage?.description ??
      "Technical documentation for Kova confidential vaults on BNB Chain powered by Zama FHE and ERC-7984.",
  },
};

export default function DocsIndexPage() {
  const page = getDocPageBySlug("introduction");
  if (!page) {
    notFound();
  }

  const docJsonLd = JSON.stringify(
    buildDocJsonLd({
      title: page.title,
      description: page.description,
      href: "/docs",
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
