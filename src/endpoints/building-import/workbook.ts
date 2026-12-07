import { strFromU8, unzipSync, zipSync } from "fflate";
import { readSheet, type CellValue, type Row } from "read-excel-file/node";
import { slugify } from "@/lib/utils";
import {
  BUILDING_IMPORT_HEADERS,
  BUILDING_IMPORT_LOCALES,
  BUILDING_IMPORT_MAX_ROWS,
  BUILDING_IMPORT_SHEET,
  BUILDING_IMPORT_TEXT_FIELDS,
  type BuildingImportLocale,
} from "@/lib/building-import-format";

type TextField = (typeof BUILDING_IMPORT_TEXT_FIELDS)[number][0];
type LocalizedBuildingText = Partial<Record<TextField, string>>;

export type WorkbookRow = {
  row: number;
  name: string;
  text: Record<BuildingImportLocale, LocalizedBuildingText>;
  slugs: Record<BuildingImportLocale, string>;
  city: string;
  buildingTypes: string[];
  position?: [number, number];
  issues: string[];
};

const requiredHeaders = ["name_hu", "name_en", "city", "building_types"];
const maxSheetRow = 2_000;

function boundedWorkbook(bytes: Uint8Array): Buffer {
  let entryCount = 0;
  let expandedSize = 0;
  const files = unzipSync(bytes, {
    filter: ({ name, size, originalSize }) => {
      if (++entryCount > 128)
        throw new Error("Workbook contains too many files.");
      if (!/^[\w.\[\]/-]+\.(?:xml|rels)$/.test(name)) return false;
      expandedSize += Math.max(size, originalSize);
      if (expandedSize > 12 * 1024 * 1024)
        throw new Error("Workbook data is too large.");
      return true;
    },
  });

  // A sparse worksheet can otherwise expand to millions of cells during parsing.
  for (const [name, file] of Object.entries(files)) {
    if (!name.endsWith(".xml")) continue;
    const xml = strFromU8(file);
    if (!/<(?:[\w.-]+:)?sheetData\b/.test(xml)) continue;
    let rows = 0;
    for (const tag of xml.matchAll(/<(?:[\w.-]+:)?(row|c)\b([^>]*)>/g)) {
      const address = tag[2]?.match(/\s+r\s*=\s*(["'])(.*?)\1/)?.[2];
      if (tag[1] === "row" && ++rows <= maxSheetRow && address === undefined)
        continue;

      const match = address?.match(
        tag[1] === "row"
          ? /^([1-9]\d{0,3})$/
          : /^(?:[A-Z]|A[A-Z])([1-9]\d{0,3})$/,
      );
      if (rows > maxSheetRow || !match?.[1] || Number(match[1]) > maxSheetRow) {
        throw new Error(
          "Worksheet data extends beyond row 2,000 or column AZ. Use the template and remove extra rows or columns.",
        );
      }
    }
  }

  // Pass only the bounded XML entries to the Excel reader.
  return Buffer.from(zipSync(files, { level: 0 }));
}

function readRow(
  cells: Row,
  columns: Map<string, number>,
  row: number,
): WorkbookRow {
  const issues: string[] = [];
  const value = (header: string) => cells[columns.get(header) ?? -1];
  const textValue = (header: string) => {
    const cell = value(header);
    if (cell == null) return "";
    if (typeof cell === "string") {
      if (cell.includes("\0")) {
        issues.push(`${header} contains an invalid character.`);
        return "";
      }
      return cell.trim();
    }
    issues.push(`${header} must be entered as text.`);
    return "";
  };
  const text: WorkbookRow["text"] = { hu: {}, en: {} };
  const slugs = { hu: "", en: "" };
  for (const locale of BUILDING_IMPORT_LOCALES) {
    for (const [field, header] of BUILDING_IMPORT_TEXT_FIELDS) {
      const content = textValue(`${header}_${locale}`);
      if (content) text[locale][field] = content;
    }
    slugs[locale] = slugify(text[locale].name ?? "");
    if (!text[locale].name) issues.push(`name_${locale} is required.`);
    else if (!slugs[locale])
      issues.push(
        `name_${locale} must contain characters that can form a URL slug.`,
      );
  }

  const city = textValue("city");
  if (!city) issues.push("city is required.");
  const buildingTypes = textValue("building_types")
    .split(/[|\n]/)
    .map((name) => name.trim())
    .filter(Boolean);
  if (buildingTypes.length === 0)
    issues.push("Enter at least one existing building type.");

  const latitude = value("latitude");
  const longitude = value("longitude");
  const coordinate = (
    cell: CellValue | null | undefined,
    column: string,
    limit: number,
  ) => {
    if (cell == null || cell === "") {
      issues.push(
        `${column} is required when the other coordinate is supplied.`,
      );
      return;
    }
    const number =
      typeof cell === "number"
        ? cell
        : typeof cell === "string" && /^[+-]?\d+(?:[.,]\d+)?$/.test(cell.trim())
          ? Number(cell.replace(",", "."))
          : NaN;
    if (Number.isFinite(number) && Math.abs(number) <= limit) return number;
    issues.push(
      `${column} must be a decimal number between ${-limit} and ${limit}.`,
    );
  };
  let position: WorkbookRow["position"];
  if (
    (latitude != null && latitude !== "") ||
    (longitude != null && longitude !== "")
  ) {
    const lat = coordinate(latitude, "latitude", 90);
    const lon = coordinate(longitude, "longitude", 180);
    if (lat !== undefined && lon !== undefined) position = [lat, lon];
  }
  return {
    row,
    name: [text.hu.name, text.en.name].filter(Boolean).join(" / "),
    text,
    slugs,
    city,
    buildingTypes,
    position,
    issues,
  };
}

export async function readBuildingWorkbook(
  bytes: Uint8Array,
): Promise<WorkbookRow[]> {
  const workbook = boundedWorkbook(bytes);
  let data;
  try {
    data = await readSheet(workbook, BUILDING_IMPORT_SHEET);
  } catch {
    throw new Error(
      `Excel could not read the "${BUILDING_IMPORT_SHEET}" sheet. Check that the sheet exists and its cells contain valid values.`,
    );
  }
  const columns = new Map<string, number>();
  data[0]?.forEach((value, index) => {
    if (value == null && data.every((row) => row[index] == null)) return;
    const header = typeof value === "string" ? value.trim().toLowerCase() : "";
    if (!BUILDING_IMPORT_HEADERS.includes(header)) {
      throw new Error(
        `Unrecognized header in column ${index + 1}: ${header || "(blank)"}. Use the template headers.`,
      );
    }
    if (columns.has(header)) throw new Error(`Duplicate column: ${header}.`);
    columns.set(header, index);
  });
  const missing = requiredHeaders.filter((header) => !columns.has(header));
  if (missing.length)
    throw new Error(`Missing required columns: ${missing.join(", ")}.`);

  const rows = data
    .slice(1)
    .flatMap((cells, index) =>
      cells.some((cell) => cell != null)
        ? [readRow(cells, columns, index + 2)]
        : [],
    );
  if (rows.length === 0)
    throw new Error("Add at least one building below the header row.");
  if (rows.length > BUILDING_IMPORT_MAX_ROWS) {
    throw new Error(
      `This workbook has ${rows.length} buildings. Split it into files with at most ${BUILDING_IMPORT_MAX_ROWS} rows each.`,
    );
  }
  return rows;
}
