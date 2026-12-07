export const BUILDING_IMPORT_SHEET = "Buildings";
export const BUILDING_IMPORT_TEMPLATE = "/templates/building-import.xlsx";
export const BUILDING_IMPORT_MAX_ROWS = 500;
export const BUILDING_IMPORT_MAX_BYTES = 2 * 1024 * 1024;
export const BUILDING_IMPORT_BATCH_SIZE = 25;

export const BUILDING_IMPORT_LOCALES = ["hu", "en"] as const;
export type BuildingImportLocale = (typeof BUILDING_IMPORT_LOCALES)[number];

export const BUILDING_IMPORT_TEXT_FIELDS = [
  ["name", "name"],
  ["summary", "summary"],
  ["history", "history"],
  ["style", "style"],
  ["presentDay", "present_day"],
  ["famousResidents", "connected_persons_and_events"],
  ["renovation", "renovation"],
] as const;

export const BUILDING_IMPORT_HEADERS = [
  "name_hu",
  "name_en",
  "city",
  "building_types",
  "latitude",
  "longitude",
  ...BUILDING_IMPORT_TEXT_FIELDS.slice(1).flatMap(([, header]) =>
    BUILDING_IMPORT_LOCALES.map((locale) => `${header}_${locale}`),
  ),
];

export type BuildingImportRowReport = {
  row: number;
  name: string;
  status: "ready" | "skipped" | "created";
  issues: string[];
  warnings: string[];
  location?: string;
  buildingTypes?: string[];
  id?: number;
};

export type BuildingImportResponse = {
  rows: BuildingImportRowReport[];
  fingerprint: string;
};
