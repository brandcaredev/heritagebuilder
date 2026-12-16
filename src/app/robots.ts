import { getSitemapBaseUrl } from "@/lib/sitemap-xml";
import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSitemapBaseUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/_next/static/", "/media/"],
        disallow: ["/admin", "/api/", "/_next/", "/payload/", "/*.json$"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
