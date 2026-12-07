import { isAdmin } from "@/access/isAdmin";
import type { CollectionConfig } from "payload";

const Users: CollectionConfig = {
  slug: "users",
  auth: true,
  admin: {
    useAsTitle: "email",
    hidden: ({ user }) => !isAdmin({ user }),
  },
  fields: [
    {
      name: "role",
      type: "select",
      options: [
        { label: "Admin", value: "admin" },
        { label: "Moderator", value: "moderator" },
      ],
      required: true,
      defaultValue: "moderator",
      access: {
        create: ({ req }) => isAdmin(req),
        update: ({ req }) => isAdmin(req),
      },
    },
    {
      name: "notifyOnNewBuilding",
      type: "checkbox",
      label: "Email when a new entity needs approval",
      defaultValue: false,
    },
  ],
  hooks: {
    beforeValidate: [
      async ({ data, operation, req }) => {
        // Payload's first-user registration bypasses access checks on an empty collection.
        if (operation === "create" && !req.user) {
          const users = await req.payload.count({ collection: "users", req });
          if (users.totalDocs === 0) return { ...data, role: "admin" };
        }
        return data;
      },
    ],
  },
  access: {
    read: ({ req }) =>
      isAdmin(req) || (req.user ? { id: { equals: req.user.id } } : false),
    create: ({ req }) => isAdmin(req),
    update: ({ req }) =>
      isAdmin(req) || (req.user ? { id: { equals: req.user.id } } : false),
    delete: ({ req }) => isAdmin(req),
  },
};

export default Users;
