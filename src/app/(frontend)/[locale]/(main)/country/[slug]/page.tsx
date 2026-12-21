import { getLocalizedParams } from "@/i18n/route-params";
import BuildingList from "@/_components/building-list";
import { Locales, LocaleType } from "@/lib/constans";
import { getBuildingsByFilter } from "@/lib/queries/building";
import { getBuildingTypes } from "@/lib/queries/building-type";
import { getCountries, getCountryBySlug } from "@/lib/queries/country";
import { createMetadata } from "@/lib/seo-utils";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import CountryPage from "./page.client";

type Props = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
  params: Promise<{ slug: string; locale: string }>;
};

export const generateStaticParams = async () => {
  const params = [];

  for (const locale of Object.values(Locales)) {
    const countries = await getCountries(locale as LocaleType);
    const countryParams = countries.map((country) => ({
      locale,
      slug: country.slug,
    }));
    params.push(...countryParams);
  }

  return params;
};

export const generateMetadata = async ({
  params,
}: Props): Promise<Metadata> => {
  const { locale, slug } = await getLocalizedParams(params);
  const country = await getCountryBySlug(locale, slug);
  if (!country) return {};

  const path = locale === 'hu' ? `/orszag/${country.slug}` : `/country/${country.slug}`;
  const description = `Explore heritage buildings and historical sites in ${country.name}`;
  
  return createMetadata({
    title: country.name,
    description,
    path,
    locale,
    image: country.image,
  });
};

const CountryMainPage = async (props: Props) => {
  const params = await getLocalizedParams(props.params);
  const { slug, locale } = params;
  const searchParams = await props.searchParams;

  if (!slug) return notFound();
  const country = await getCountryBySlug(locale, slug);
  const buildingTypes = await getBuildingTypes(locale);
  if (!country) return notFound();

  const page =
    typeof searchParams?.page === "string" ? Number(searchParams.page) : 1;
  const { buildings, totalPages } = await getBuildingsByFilter(
    locale,
    {
      country: {
        equals: country.id,
      },
      ...(searchParams?.buildingType && {
        "buildingTypes.slug": {
          equals: searchParams.buildingType,
        },
      }),
      ...(searchParams?.q && {
        or: [
          {
            name: {
              like: searchParams.q,
            },
          },
          {
            summary: {
              like: searchParams.q,
            },
          },
        ],
      }),
    },
    12,
    page,
  );
  return (
    <div>
      <CountryPage country={country} buildingTypes={buildingTypes} />
      <BuildingList
        buildingTypes={buildingTypes}
        buildings={buildings}
        buildingTypeFilter={searchParams?.buildingType as string}
        totalPages={totalPages}
        page={page}
      />
    </div>
  );
};

export default CountryMainPage;
