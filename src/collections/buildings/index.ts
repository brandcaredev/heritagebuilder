import { authenticatedOrPublished } from "@/access/authenticatesOrPublished";
import { buildingImportEndpoint } from "@/endpoints/building-import";
import { checkSlugUniqueness } from "@/hooks/slug-uniqueness";
import { formatSlug } from "@/lib/utils";
import { revalidateTag } from "next/cache";
import type { CollectionConfig } from "payload";
import { isNextBuild } from "payload/shared";
import { approvalEmail } from "./hooks/approvalEmail";
import { newBuildingEmail } from "./hooks/newBuildingEmail";
import { checkIfCanUpdate } from "./hooks/checkIfCanUpdate";
import { recordBuildingSlugAlias } from "./hooks/recordSlugAlias";

export const Buildings: CollectionConfig = {
  slug: "buildings",
  endpoints: [buildingImportEndpoint],
  fields: [
    {
      name: "name",
      type: "text",
      required: true,
      localized: true,
      index: true,
      admin: {
        components: {
          Field: "@/collections/buildings/field-with-suggestions#default",
        },
      },
    },
    {
      name: "slug",
      type: "text",
      required: true,
      localized: true,
      index: true,
      hooks: {
        beforeValidate: [formatSlug("name")],
      },
      admin: {
        position: "sidebar",
        readOnly: true,
      },
    },
    {
      name: "summary",
      type: "textarea",
      localized: true,
      required: true,
      admin: {
        components: {
          Field: "@/collections/buildings/field-with-suggestions#default",
        },
      },
    },
    {
      name: "buildingTypes",
      type: "relationship",
      relationTo: "building-types",
      hasMany: true,
      required: true,
      minRows: 1,
      admin: {
        description: "Choose one or more building types.",
      },
    },
    {
      name: "history",
      type: "textarea",
      localized: true,
      required: true,
      admin: {
        components: {
          Field: "@/collections/buildings/field-with-suggestions#default",
        },
      },
    },
    {
      name: "style",
      type: "textarea",
      localized: true,
      required: true,
      admin: {
        components: {
          Field: "@/collections/buildings/field-with-suggestions#default",
        },
      },
    },
    {
      name: "presentDay",
      type: "textarea",
      localized: true,
      required: true,
      admin: {
        components: {
          Field: "@/collections/buildings/field-with-suggestions#default",
        },
      },
    },
    {
      name: "famousResidents",
      type: "textarea",
      localized: true,
      label: "Connected Persons and Events",
      admin: {
        components: {
          Field: "@/collections/buildings/field-with-suggestions#default",
        },
      },
    },
    {
      name: "renovation",
      type: "textarea",
      localized: true,
      admin: {
        components: {
          Field: "@/collections/buildings/field-with-suggestions#default",
        },
      },
    },
    {
      name: "featuredImage",
      type: "upload",
      required: true,
      relationTo: "buildings-media",
    },
    {
      name: "images",
      type: "upload",
      hasMany: true,
      relationTo: "buildings-media",
      required: true,
    },
    {
      name: "position",
      type: "point",
      required: true,
      admin: {
        components: {
          Field: "@/collections/cities/custom-position-selector",
        },
      },
    },
    {
      name: "country",
      type: "relationship",
      relationTo: "countries",
      required: true,
    },
    {
      name: "county",
      type: "relationship",
      relationTo: "counties",
    },
    {
      name: "city",
      type: "relationship",
      relationTo: "cities",
    },
    {
      name: "localGuides",
      label: "Local guides",
      type: "relationship",
      relationTo: "guides",
      hasMany: true,
      filterOptions: {
        _status: {
          equals: "published",
        },
      },
      admin: {
        description:
          "Only explicitly assigned, approved guides appear on this building page.",
      },
    },
    {
      name: "creatorName",
      type: "text",
    },
    {
      name: "creatorEmail",
      type: "text",
    },
    {
      name: "source",
      type: "array",
      fields: [
        {
          name: "sourceType",
          type: "select",
          options: [
            { label: "Book", value: "book" },
            { label: "Website", value: "website" },
            { label: "Other", value: "other" },
          ],
          defaultValue: "book",
          required: true,
        },
        {
          name: "bookAuthor",
          type: "text",
          admin: {
            condition: (data, siblingData) => siblingData.sourceType === "book",
          },
        },
        {
          name: "bookTitle",
          type: "text",
          admin: {
            condition: (data, siblingData) => siblingData.sourceType === "book",
          },
        },
        {
          name: "bookYear",
          type: "number",
          admin: {
            condition: (data, siblingData) => siblingData.sourceType === "book",
          },
        },
        {
          name: "bookPublisher",
          type: "text",
          admin: {
            condition: (data, siblingData) => siblingData.sourceType === "book",
          },
        },
        {
          name: "websiteUrl",
          type: "text",
          admin: {
            condition: (data, siblingData) =>
              siblingData.sourceType === "website",
          },
        },
        {
          name: "otherSource",
          type: "text",
          admin: {
            condition: (data, siblingData) =>
              siblingData.sourceType === "other",
          },
        },
      ],
    },
    {
      name: "suggestionsCount",
      type: "number",
      defaultValue: 0,
      admin: {
        readOnly: true,
        hidden: true,
      },
    },
  ],
  admin: {
    useAsTitle: "name",
    components: {
      beforeList: ["@/components/payload/building-import/BuildingImport"],
    },
    defaultColumns: [
      "id",
      "slug",
      "name",
      "summary",
      "_status",
      "suggestionsCount",
      "createdAt",
    ],
  },
  versions: {
    drafts: true,
  },
  hooks: {
    beforeChange: [
      async (args) => {
        if (args.operation === "update") {
          await checkIfCanUpdate(args);
        }
        await checkSlugUniqueness("buildings")(args);
      },
    ],
    afterChange: [
      async (args) => {
        const { doc, context, previousDoc } = args;
        delete context.imageIds;
        await approvalEmail(args);
        if (!context.buildingWorkbookImport) await newBuildingEmail(args);
        if (doc._status === "draft" && previousDoc?._status !== "published") {
          return;
        }
        await recordBuildingSlugAlias(args);
        if (!isNextBuild()) {
          revalidateTag("buildings", "max");
        }
      },
    ],
    afterDelete: [
      () => {
        if (!isNextBuild()) {
          revalidateTag("buildings", "max");
        }
      },
    ],
    afterError: [
      async ({ req, context }) => {
        const temporaryImageIds = context.imageIds as string[];
        if (temporaryImageIds?.[0]) {
          await Promise.all(
            temporaryImageIds.map(async (imageId) => {
              await req.payload.delete({
                collection: "buildings-media",
                id: imageId,
              });
            }),
          );
        }
      },
    ],
  },
  access: {
    read: authenticatedOrPublished,
    create: () => true,
    update: () => true,
    delete: ({ req: { user } }) => Boolean(user), // Only logged in users can delete
  },
};
