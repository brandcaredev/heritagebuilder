import { getPathname } from "@/i18n/routing";
import { Locales, type LocaleType } from "@/lib/constans";
import {
  getSitemapBaseUrl,
  sitemapResponse,
  type SitemapEntry,
} from "@/lib/sitemap-xml";
import config from "@payload-config";
import { getPayload, type Payload } from "payload";

const locales = Object.values(Locales);
const collectionPaths = {
  buildings: "/building/[slug]",
  cities: "/city/[slug]",
  counties: "/county/[slug]",
  countries: "/country/[slug]",
  guides: "/guide/[slug]",
  "building-types": "/building-type/[slug]",
} as const;

type SitemapCollection = keyof typeof collectionPaths;

const sections = {
  buildings: ["buildings"],
  locations: ["countries", "counties", "cities"],
  other: ["guides", "building-types"],
} as const satisfies Record<string, readonly SitemapCollection[]>;

const staticPages = [
  "/",
  "/map",
  "/new",
  "/terms-of-service",
  "/cookies-policy",
  "/about-us",
] as const;

function getStaticEntries(baseUrl: string): SitemapEntry[] {
  return staticPages.flatMap((page) => {
    const alternates = {
      hu: baseUrl + getPathname({ locale: "hu", href: page }),
      en: baseUrl + getPathname({ locale: "en", href: page }),
    };

    return locales.map((locale) => ({ url: alternates[locale], alternates }));
  });
}

async function getCollectionEntries(
  payload: Payload,
  collection: SitemapCollection,
  baseUrl: string,
): Promise<SitemapEntry[]> {
  const localizedDocuments = await Promise.all(
    locales.map(async (locale) => {
      const { docs } = await payload.find({
        collection,
        locale,
        fallbackLocale: false,
        draft: false,
        overrideAccess: false,
        depth: 0,
        pagination: false,
        sort: "id",
        where: {
          _status: { equals: "published" },
          name: { not_equals: null },
        },
        select: { slug: true, updatedAt: true },
      });

      return { locale, docs };
    }),
  );

  const entriesById = new Map<
    number,
    Partial<Record<LocaleType, SitemapEntry>>
  >();

  for (const { locale, docs } of localizedDocuments) {
    for (const { id, slug, updatedAt } of docs) {
      if (!slug) continue;

      const url =
        baseUrl +
        getPathname({
          locale,
          href: {
            pathname: collectionPaths[collection],
            params: { slug: encodeURIComponent(slug) },
          },
        });
      const lastModified = updatedAt ? new Date(updatedAt) : undefined;
      const entries = entriesById.get(id) ?? {};
      entries[locale] = {
        url,
        lastModified:
          lastModified && Number.isFinite(lastModified.getTime())
            ? lastModified.toISOString()
            : undefined,
      };
      entriesById.set(id, entries);
    }
  }

  return Array.from(entriesById.values()).flatMap((entries) => {
    const { hu, en } = entries;
    if (hu && en) {
      const alternates = { hu: hu.url, en: en.url };
      return [
        { ...hu, alternates },
        { ...en, alternates },
      ];
    }

    return Object.values(entries);
  });
}

export async function contentSitemapResponse(section: keyof typeof sections) {
  const baseUrl = getSitemapBaseUrl();
  const payload = await getPayload({ config });
  const collections = await Promise.all(
    sections[section].map((collection) =>
      getCollectionEntries(payload, collection, baseUrl),
    ),
  );

  const entries = section === "other" ? getStaticEntries(baseUrl) : [];
  const uniqueEntries = new Map(
    entries.concat(...collections).map((entry) => [entry.url, entry]),
  );

  return sitemapResponse(Array.from(uniqueEntries.values()));
}
