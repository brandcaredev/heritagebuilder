import { getLocalizedParams } from "@/i18n/route-params";
import { getBuildings } from "@/lib/queries/building";
import BuildingsMapClient from "@/_components/buildings-map.client";

export default async function MapPage(props: {
  params: Promise<{ locale: string }>;
}) {
  const params = await getLocalizedParams(props.params);

  const { locale } = params;

  const buildings = await getBuildings(locale);

  return (
    <BuildingsMapClient
      buildings={buildings}
      //footer 248 header 56
      className="h-[calc(100vh-56px)]"
    />
  );
}
