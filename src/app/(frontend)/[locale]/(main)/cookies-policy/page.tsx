import LegalPage from "@/_components/legal-page";
import type { LocaleType } from "@/lib/constans";
export const dynamic = "force-static";

const CookiePolicyPage = async (props: {
  params: Promise<{ locale: LocaleType }>;
}) => {
  const { locale } = await props.params;

  return <LegalPage slug="cookies-policy" locale={locale} />;
};
export default CookiePolicyPage;
