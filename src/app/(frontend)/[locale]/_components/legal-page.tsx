import RichText from "@/_components/richtext";
import type { LocaleType } from "@/lib/constans";
import config from "@payload-config";
import { unstable_cache } from "next/cache";
import { notFound } from "next/navigation";
import { getPayload } from "payload";

type LegalPageSlug = "cookies-policy" | "terms-of-service";

const getLegalPage = unstable_cache(
  async (slug: LegalPageSlug, locale: LocaleType) => {
    const payload = await getPayload({ config });
    return payload.findGlobal({ slug, locale, depth: 0 });
  },
  [],
  { tags: ["legal-pages"] },
);

const contentClasses =
  "space-y-2 [&_a]:text-green [&_a]:underline [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:ps-6 [&_ul]:list-disc [&_ul]:ps-6";

export default async function LegalPage({
  slug,
  locale,
}: {
  slug: LegalPageSlug;
  locale: LocaleType;
}) {
  const page = await getLegalPage(slug, locale);
  if (!page.title || !page.introduction) return notFound();

  return (
    <article className="bg-brown-50 text-brown-900 mx-auto max-w-4xl rounded-lg p-6 shadow-sm">
      <h1 className="mb-6 text-center text-3xl font-bold">{page.title}</h1>
      <RichText
        data={page.introduction}
        className={contentClasses}
        enableGutter={false}
        enableProse={false}
      />
      {page.sections?.map((section) => (
        <details
          key={section.id}
          name={slug}
          className="border-brown-200 mt-4 border-t pt-4"
        >
          <summary className="marker:text-green cursor-pointer text-lg font-semibold">
            {section.heading}
          </summary>
          <RichText
            data={section.content}
            className={`${contentClasses} mt-3 ps-4`}
            enableGutter={false}
            enableProse={false}
          />
        </details>
      ))}
      {page.contact && (
        <footer className="border-brown-200 mt-6 border-t pt-6">
          <RichText
            data={page.contact}
            className={contentClasses}
            enableGutter={false}
            enableProse={false}
          />
        </footer>
      )}
    </article>
  );
}
