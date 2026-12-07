import type { Payload, PayloadRequest } from "payload";
import { isAdmin } from "@/access/isAdmin";
import { BuildingImportPanel } from "./BuildingImportPanel";

type Props = {
  user: PayloadRequest["user"];
  payload: Payload;
};

export default function BuildingImport({ user, payload }: Props) {
  if (!isAdmin({ user })) return null;
  const { api, admin } = payload.config.routes;
  return (
    <BuildingImportPanel
      endpoint={`${api}/buildings/bulk-import`}
      buildingsPath={`${admin}/collections/buildings`}
    />
  );
}
