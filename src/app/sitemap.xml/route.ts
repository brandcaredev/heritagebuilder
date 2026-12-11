import { sitemapIndexResponse } from "@/lib/sitemap-xml";

export function GET() {
  return sitemapIndexResponse();
}
