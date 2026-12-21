import { getLocalizedParams } from "@/i18n/route-params";
import LegalPage from "@/_components/legal-page";
export const dynamic = "force-static";

const CookiePolicyPage = async (props: {
  params: Promise<{ locale: string }>;
}) => {
  const { locale } = await getLocalizedParams(props.params);

  return <LegalPage slug="cookies-policy" locale={locale} />;
};
export default CookiePolicyPage;
