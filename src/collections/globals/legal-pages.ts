import { revalidateTag } from "next/cache";
import type { GlobalConfig } from "payload";
import { isNextBuild } from "payload/shared";

const legalPage = (slug: string, label: string): GlobalConfig => ({
  slug,
  label,
  access: {
    read: () => true,
    update: ({ req: { user } }) => Boolean(user),
  },
  fields: [
    { name: "title", type: "text", required: true, localized: true },
    { name: "introduction", type: "richText", required: true, localized: true },
    {
      name: "sections",
      type: "array",
      localized: true,
      fields: [
        { name: "heading", type: "text", required: true },
        { name: "content", type: "richText", required: true },
      ],
    },
    { name: "contact", type: "richText", localized: true },
  ],
  hooks: {
    afterChange: [
      () => {
        if (!isNextBuild()) {
          revalidateTag("legal-pages", "max");
        }
      },
    ],
  },
});

export const CookiesPolicy = legalPage("cookies-policy", "Cookie Policy");
export const TermsOfService = legalPage("terms-of-service", "Terms of Service");
