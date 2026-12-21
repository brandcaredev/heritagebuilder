import { getLocalizedParams } from "@/i18n/route-params";
import NewBuildingForm from "@/_components/new-building";
import { getBuildingTypes } from "@/lib/queries/building-type";
import { getCountriesCodes } from "@/lib/queries/country";

export default async function NewBuilding(props: {
  params: Promise<{ locale: string }>;
}) {
  const params = await getLocalizedParams(props.params);

  const { locale } = params;

  const buildingTypes = await getBuildingTypes(locale);
  const countries = await getCountriesCodes();

  return (
    <NewBuildingForm buildingTypes={buildingTypes} countries={countries} />
  );
}
