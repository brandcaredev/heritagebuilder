import { getLocalizedParams } from "@/i18n/route-params";
import LegalPage from "@/_components/legal-page";
export const dynamic = "force-static";

const TermsPage = async (props: {
  params: Promise<{ locale: string }>;
}) => {
  const { locale } = await getLocalizedParams(props.params);

  return <LegalPage slug="terms-of-service" locale={locale} />;
};
export default TermsPage;
