import { getLocalizedParams } from "@/i18n/route-params";
import { Divider } from "@/components/icons";
import { WebsiteStructuredData } from "@/components/structured-data";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/routing";
import { getMediaUrl } from "@/lib/media";
import { getBuildings } from "@/lib/queries/building";
import { getBuildingTypes } from "@/lib/queries/building-type";
import { getCountriesBasic } from "@/lib/queries/country";
import { createMetadata } from "@/lib/seo-utils";
import config from "@payload-config";
import type { Metadata, ResolvingMetadata } from "next";
import { getTranslations } from "next-intl/server";
import Image from "next/image";
import { getPayload } from "payload";
import type { City, Country, Media } from "payload-types";
import { Suspense } from "react";
import Description from "@/app/(frontend)/[locale]/_components/description";
import AllBuildingsMap from "@/_components/all-buildings-map";
import Newsletter from "@/_components/newsletter";
import VideoCarousel from "@/_components/video-carousel";

type Props = {
  params: Promise<{ locale: string }>;
};

const payload = await getPayload({ config });

export const generateMetadata = async (
  { params }: Props,
  parent: ResolvingMetadata,
): Promise<Metadata> => {
  const { locale } = await getLocalizedParams(params);
  const t = await getTranslations();
  const title = (await parent).title || "Heritage Builder";

  return createMetadata({
    title: typeof title === "string" ? title : "Heritage Builder",
    description: t("description"),
    path: "/",
    locale,
  });
};

const MainPage = async (props: Props) => {
  const params = await getLocalizedParams(props.params);
  const { locale } = params;
  const t = await getTranslations();

  const countries = await getCountriesBasic(locale);
  const buildingTypes = await getBuildingTypes(locale);
  const { docs: youtubeLinks } = await payload.find({
    collection: "youtube-links",
    locale: locale,
    where: {
      language: {
        equals: locale,
      },
    },
  });
  const buildings = await getBuildings(locale, 10, "-createdAt");

  const community = await payload.findGlobal({
    slug: "community",
    locale,
  });

  const aboutUs = await payload.findGlobal({
    slug: "about-us",
    locale,
  });

  return (
    <>
      <WebsiteStructuredData locale={locale} />
      <div className="flex flex-col gap-10">
        <div className="flex flex-col gap-4 lg:flex-row">
          {/* Main Content */}
          <div className="lg:w-4/6">
            <h1 className="text-brown mb-8 text-4xl font-extrabold">
              {t("page.discover")}
            </h1>

            {/* Country Grid */}
            <div className="mb-8 grid gap-2.5 md:grid-cols-2">
              {countries.map((country) => (
                <Link
                  key={country.id}
                  href={{
                    pathname: "/country/[slug]",
                    params: { slug: country.slug },
                  }}
                  className="group relative aspect-426/290 overflow-hidden rounded-lg"
                >
                  <Image
                    src={getMediaUrl(country.image as Media, "main")}
                    alt={`${country.name}country image`}
                    width={600}
                    height={400}
                    sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                    className="h-full w-full object-cover transition-transform group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-linear-to-t from-black/60 to-transparent" />
                  <h2 className="absolute bottom-4 left-4 text-3xl font-extrabold text-white">
                    {country.name}
                  </h2>
                </Link>
              ))}
            </div>

            {/* About Us Section */}
            <Description locale={locale} />
            {/* Building Types Grid */}
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
              {buildingTypes.map((type) => {
                return (
                  <Link
                    key={type.id}
                    href={{
                      pathname: "/building-type/[slug]",
                      params: { slug: type.slug },
                    }}
                    className="group relative aspect-135/200 overflow-hidden rounded-lg"
                  >
                    <Image
                      src={getMediaUrl(type.image as Media, "thumbnail")}
                      alt={`${type.name}building type image`}
                      width={135}
                      height={200}
                      sizes="(min-width: 1024px) 11vw, (min-width: 768px) 33vw, 50vw"
                      className="h-full w-full object-cover transition-transform group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-linear-to-t from-black/60 to-transparent" />
                    <h3 className="absolute bottom-2 left-[50%] translate-x-[-50%] text-2xl font-bold text-white lg:text-base 2xl:text-2xl">
                      {type.name}
                    </h3>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="hidden lg:block">
            <Divider height={80} />
          </div>

          {/* Latest Buildings Sidebar */}
          <div className="lg:w-2/6">
            <h2 className="text-brown mb-6 text-4xl font-bold">
              {t("page.latestBuildings")}
            </h2>
            {/* TODO: SADLY THIS NEEDS TO SCALE WHEN ADDING NEW COUNTRIES */}
            <ScrollArea className="mt-0 lg:h-[750px] 2xl:h-[800px]">
              {buildings.map((building) => {
                return (
                  <Link
                    key={building.id}
                    href={{
                      pathname: "/building/[slug]",
                      params: { slug: building.slug },
                    }}
                    className="group relative mb-4 flex items-center gap-4"
                  >
                    <div className="relative aspect-square h-[50px] w-[50px]">
                      <Image
                        src={getMediaUrl(
                          building.featuredImage as Media,
                          "thumbnail",
                        )}
                        alt={`${building.name}building image`}
                        fill
                        sizes="50px"
                        className="rounded object-cover"
                      />
                    </div>
                    <div>
                      <h3 className="text-brown group-hover:text-opacity-80 font-bold">
                        {building.name}
                      </h3>
                      <p className="text-brown-dark-20 font-source-sans-3 text-xs uppercase">
                        {`${building.city ? (building.city as City).name : ""} ${building.city && building.country ? ", " : ""} ${building.country ? (building.country as Country).name : ""}`}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </ScrollArea>
          </div>
        </div>
        {/* Map */}
        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
          <AllBuildingsMap locale={locale} />
        </Suspense>
        {/* Newsletter Section */}
        <div className="bg-brown-700 flex items-center gap-8 rounded-lg p-8">
          <Newsletter />
        </div>
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          <Link
            href="/contribution-guidelines"
            className="group relative h-[300px] overflow-hidden rounded-[20px]"
          >
            <Image
              src={getMediaUrl(community.featuredImage as Media, "card")}
              alt="Contribution guidelines"
              fill
              sizes="(min-width: 768px) 50vw, 100vw"
              className="object-cover transition-transform duration-500 group-hover:scale-110"
            />
            <div className="absolute inset-0 bg-linear-to-t from-black/80 to-transparent" />
            <h3 className="absolute bottom-8 left-8 font-serif text-3xl font-bold text-white md:text-4xl">
              {t("page.contributionGuidelines")}
            </h3>
          </Link>
          <Link
            href="/about-us"
            className="group relative h-[300px] overflow-hidden rounded-[20px]"
          >
            <Image
              src={getMediaUrl(aboutUs.featuredImage as Media, "card")}
              alt="About us"
              fill
              sizes="(min-width: 768px) 50vw, 100vw"
              className="object-cover transition-transform duration-500 group-hover:scale-110"
            />
            <div className="absolute inset-0 bg-linear-to-t from-black/80 to-transparent" />
            <h3 className="absolute bottom-8 left-1/2 -translate-x-1/2 font-serif text-3xl font-bold text-white md:text-4xl">
              {t("page.aboutUs")}
            </h3>
          </Link>
        </div>
        {/* Videos Section */}
        {youtubeLinks.length > 0 && <VideoCarousel videos={youtubeLinks} />}
      </div>
    </>
  );
};
export default MainPage;
