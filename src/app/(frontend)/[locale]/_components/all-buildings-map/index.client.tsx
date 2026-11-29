"use client";
import BuildingsMapClient from "../buildings-map.client";
import type { Building } from "payload-types";

const AllBuildingsMapClient = ({
  allBuildings,
}: { allBuildings: Building[] }) => {
  return (
    <BuildingsMapClient
      buildings={allBuildings}
      className="h-96 w-full"
    />
  );
};

export default AllBuildingsMapClient;
