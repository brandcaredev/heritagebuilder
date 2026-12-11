import type { LocaleType } from "@/lib/constans";

const sitemapNamespace = "http://www.sitemaps.org/schemas/sitemap/0.9";
const xhtmlNamespace = "http://www.w3.org/1999/xhtml";
const sitemapPaths = [
  "/sitemap-buildings.xml",
  "/sitemap-locations.xml",
  "/sitemap-other.xml",
];

export function getSitemapBaseUrl() {
  return (
    process.env.NEXT_PUBLIC_SITE_URL || "https://heritagebuilder.eu"
  ).replace(/\/+$/, "");
}

export type SitemapEntry = {
  url: string;
  lastModified?: string;
  alternates?: Partial<Record<LocaleType, string>>;
};

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function xmlResponse(lines: string[]) {
  return new Response(
    ['<?xml version="1.0" encoding="UTF-8"?>', ...lines, ""].join("\n"),
    {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "no-store",
      },
    },
  );
}

export function sitemapIndexResponse() {
  const baseUrl = getSitemapBaseUrl();

  return xmlResponse([
    `<sitemapindex xmlns="${sitemapNamespace}">`,
    ...sitemapPaths.map(
      (path) => `  <sitemap><loc>${escapeXml(baseUrl + path)}</loc></sitemap>`,
    ),
    "</sitemapindex>",
  ]);
}

export function sitemapResponse(entries: SitemapEntry[]) {
  const lines = [
    `<urlset xmlns="${sitemapNamespace}" xmlns:xhtml="${xhtmlNamespace}">`,
  ];

  for (const { url, lastModified, alternates } of entries) {
    lines.push("  <url>", `    <loc>${escapeXml(url)}</loc>`);

    if (lastModified) {
      lines.push(`    <lastmod>${escapeXml(lastModified)}</lastmod>`);
    }

    for (const [locale, href] of Object.entries(alternates ?? {})) {
      lines.push(
        `    <xhtml:link rel="alternate" hreflang="${locale}" href="${escapeXml(href)}" />`,
      );
    }

    lines.push("  </url>");
  }

  lines.push("</urlset>");
  return xmlResponse(lines);
}
