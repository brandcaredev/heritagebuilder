import { getSitemapBaseUrl } from "@/lib/sitemap-xml";
import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSitemapBaseUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/api/", "/_next/", "/payload/", "/*.json$"],
      },
      // Allow search engines to crawl media files
      {
        userAgent: "*",
        allow: "/media/",
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
