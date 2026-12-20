import type { MetadataRoute } from "next";
import { DOC_PAGES } from "@/lib/docsContent";
import { absoluteUrl } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date("2026-12-17T00:00:00.000Z");

  const coreRoutes: MetadataRoute.Sitemap = [
    {
      url: absoluteUrl("/"),
      lastModified,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: absoluteUrl("/app"),
      lastModified,
      changeFrequency: "daily",
      priority: 0.95,
    },
    {
      url: absoluteUrl("/docs"),
      lastModified,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: absoluteUrl("/Kova-Whitepaper.pdf"),
      lastModified,
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: absoluteUrl("/roadmap"),
      lastModified,
      changeFrequency: "monthly",
      priority: 0.85,
    },
    {
      url: absoluteUrl("/llms.txt"),
      lastModified,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: absoluteUrl("/assets"),
      lastModified,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: absoluteUrl("/privacy"),
      lastModified,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: absoluteUrl("/terms"),
      lastModified,
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];

  const docRoutes: MetadataRoute.Sitemap = DOC_PAGES.filter(
    (page) => page.href !== "/docs"
  ).map((page) => ({
    url: absoluteUrl(page.href),
    lastModified,
    changeFrequency: "weekly" as const,
    priority: 0.85,
  }));

  return [...coreRoutes, ...docRoutes];
}
