import { getLocalizedParams } from "@/i18n/route-params";
import Breadcrumbs from "@/_components/breadcrumbs";
import BuildingComponent from "@/_components/building";
import { Divider } from "@/components/icons";
import { BuildingStructuredData } from "@/components/structured-data";
import { Locales, LocaleType } from "@/lib/constans";
import { getMediaUrl } from "@/lib/media";
import {
  getBuildingByLegacySlug,
  getBuildingBySlug,
  getBuildings,
} from "@/lib/queries/building";
import { createMetadata, generateMetaDescription } from "@/lib/seo-utils";
import { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { Media } from "payload-types";

type Props = {
  params: Promise<{ slug: string; locale: string }>;
};

export const generateMetadata = async ({
  params,
}: Props): Promise<Metadata> => {
  const { locale, slug } = await getLocalizedParams(params);
  const building = await getBuildingBySlug(locale, slug);
  if (!building) return {};

  const path =
    locale === "hu" ? `/epulet/${building.slug}` : `/building/${building.slug}`;
  const description = generateMetaDescription(building.summary);

  return createMetadata({
    title: building.name,
    description,
    path,
    locale,
    image: building.featuredImage,
    type: "article",
  });
};

export const generateStaticParams = async () => {
  const params = [];

  for (const locale of Object.values(Locales)) {
    const buildings = await getBuildings(locale as LocaleType);
    const buildingParams = buildings.map((building) => ({
      locale,
      slug: building.slug,
    }));
    params.push(...buildingParams);
  }

  return params;
};

export default async function BuildingPage(props: Props) {
  const params = await getLocalizedParams(props.params);

  const { slug, locale } = params;

  if (!slug) return notFound();
  let building = await getBuildingBySlug(locale, slug);
  if (!building) {
    building = await getBuildingByLegacySlug(locale, slug);
    if (!building) return notFound();

    const currentPath =
      locale === "hu"
        ? `/${locale}/epulet/${building.slug}`
        : `/${locale}/building/${building.slug}`;
    permanentRedirect(currentPath);
  }

  const buildingCountry =
    building.country && typeof building.country === "object"
      ? building.country
      : null;
  const buildingCounty =
    building.county && typeof building.county === "object"
      ? building.county
      : null;
  const buildingCity =
    building.city && typeof building.city === "object" ? building.city : null;

  const breadcrumbItems = [
    ...(buildingCountry
      ? ([
          {
            name: buildingCountry.name,
            href: {
              pathname: "/country/[slug]",
              params: { slug: buildingCountry.slug },
            },
          },
        ] as const)
      : []),
    ...(buildingCounty
      ? ([
          {
            name: buildingCounty.name,
            href: {
              pathname: "/county/[slug]",
              params: { slug: buildingCounty.slug },
            },
          },
        ] as const)
      : []),
    ...(buildingCity
      ? ([
          {
            name: buildingCity.name,
            href: {
              pathname: "/city/[slug]",
              params: { slug: buildingCity.slug },
            },
          },
        ] as const)
      : []),
  ];

  const buildingImages = [
    getMediaUrl(building.featuredImage as Media, "gallery"),
    ...(building.images as Media[]).map((img) => getMediaUrl(img, "gallery")),
  ].filter((img) => typeof img === "string");
  return (
    <>
      <BuildingStructuredData building={building} locale={locale} />
      <div className="mb-6 flex w-fit flex-col pb-2">
        <Breadcrumbs items={breadcrumbItems} />
        <Divider orientation="horizontal" />
      </div>
      <BuildingComponent building={building} buildingImages={buildingImages} />
    </>
  );
}
