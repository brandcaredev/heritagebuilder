"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type BuildingsMapComponent from "./buildings-map";

type BuildingsMapProps = ComponentProps<typeof BuildingsMapComponent>;

const BuildingsMap = dynamic<BuildingsMapProps>(
  () => import("./buildings-map"),
  { ssr: false },
);

export default function BuildingsMapClient(props: BuildingsMapProps) {
  return <BuildingsMap {...props} />;
}
