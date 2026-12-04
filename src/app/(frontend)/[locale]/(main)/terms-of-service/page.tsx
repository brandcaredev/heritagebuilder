import LegalPage from "@/_components/legal-page";
import type { LocaleType } from "@/lib/constans";
export const dynamic = "force-static";

const TermsPage = async (props: {
  params: Promise<{ locale: LocaleType }>;
}) => {
  const { locale } = await props.params;

  return <LegalPage slug="terms-of-service" locale={locale} />;
};
export default TermsPage;
