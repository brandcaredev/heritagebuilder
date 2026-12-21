import { Locales, type LocaleType } from "@/lib/constans";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";

const locales: readonly LocaleType[] = Object.values(Locales);

// Layouts, pages and metadata can render independently. Validate their route
// parameters before they are used in localized Payload queries.
export async function getLocalizedParams<T extends { locale: string }>(
  params: Promise<T>,
) {
  const resolved = await params;
  if (!hasLocale(locales, resolved.locale)) {
    notFound();
  }
  return { ...resolved, locale: resolved.locale };
}
