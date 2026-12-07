import type { PayloadRequest, Where } from "payload";
import {
  BUILDING_IMPORT_LOCALES,
  type BuildingImportLocale,
  type BuildingImportRowReport,
} from "@/lib/building-import-format";
import type { WorkbookRow } from "./workbook";

type Relation = {
  id: number;
  name: unknown;
  _status?: "draft" | "published" | null;
};

type LocatedRelation = Relation & {
  country?: number | null;
  county?: number | null;
};
type ReferenceCollection =
  | "cities"
  | "counties"
  | "countries"
  | "building-types";

export type CheckedRow = {
  input: WorkbookRow;
  report: BuildingImportRowReport;
  relationships?: {
    city: number;
    county: number;
    country: number;
    buildingTypes: number[];
  };
};

const localized = (value: unknown) =>
  value && typeof value === "object"
    ? (value as Partial<Record<BuildingImportLocale, string | null>>)
    : {};

const label = (record: Relation) => {
  const { hu, en } = localized(record.name);
  return [...new Set([hu, en].filter(Boolean))].join(" / ") || `#${record.id}`;
};

const matchKey = (name: string) =>
  name.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();

function nameIndex<T extends Relation>(records: T[]) {
  const index = new Map<string, T[]>();
  for (const record of records) {
    const names = Object.values(localized(record.name)).filter(
      (name): name is string => Boolean(name),
    );
    for (const key of new Set(names.map(matchKey))) {
      const matches = index.get(key) ?? [];
      matches.push(record);
      index.set(key, matches);
    }
  }
  return index;
}

async function referenceRecords(
  req: PayloadRequest,
  collection: ReferenceCollection,
  ids?: number[],
) {
  if (ids?.length === 0) return [];
  const select = {
    name: true,
    _status: true,
    ...(collection === "cities"
      ? { county: true, country: true }
      : collection === "counties"
        ? { country: true }
        : {}),
  } as const;
  const options = {
    collection,
    locale: "all",
    fallbackLocale: false,
    depth: 0,
    pagination: false,
    overrideAccess: false,
    select,
    ...(ids ? { where: { id: { in: ids } } } : {}),
  } as const;
  const [base, latest] = await Promise.all([
    req.payload.find({ ...options, req: { ...req } }),
    req.payload.find({ ...options, draft: true, req: { ...req } }),
  ]);
  const records = new Map(latest.docs.map((doc) => [doc.id, doc]));
  for (const doc of base.docs) {
    if (doc._status === "published" || !records.has(doc.id))
      records.set(doc.id, doc);
  }
  return [...records.values()] as LocatedRelation[];
}

export async function existingBuildingSlugs(
  req: PayloadRequest,
  rows: WorkbookRow[],
) {
  const candidates = new Set(
    rows.flatMap(({ slugs }) => Object.values(slugs)).filter(Boolean),
  );
  const result = { hu: new Set<string>(), en: new Set<string>() };
  if (candidates.size === 0) return result;

  const where: Where = { slug: { in: [...candidates] } };
  const options = {
    collection: "buildings",
    locale: "all",
    fallbackLocale: false,
    depth: 0,
    pagination: false,
    overrideAccess: false,
    select: { slug: true },
    where,
  } as const;
  // Within an import transaction both reads share its database connection.
  const base = await req.payload.find({ ...options, req: { ...req } });
  const latest = await req.payload.find({
    ...options,
    draft: true,
    req: { ...req },
  });
  for (const document of [...base.docs, ...latest.docs]) {
    const slugs = localized(document.slug);
    for (const locale of BUILDING_IMPORT_LOCALES) {
      const slug = slugs[locale];
      if (slug) result[locale].add(slug);
    }
  }
  return result;
}

export const duplicateIssues = (
  row: WorkbookRow,
  existing: Awaited<ReturnType<typeof existingBuildingSlugs>>,
) =>
  BUILDING_IMPORT_LOCALES.flatMap((locale) =>
    existing[locale].has(row.slugs[locale])
      ? [
          `A building draft or published building already uses the ${locale.toUpperCase()} slug "${row.slugs[locale]}".`,
        ]
      : [],
  );

export async function checkRows(
  req: PayloadRequest,
  rows: WorkbookRow[],
): Promise<CheckedRow[]> {
  const [cities, types, existing] = await Promise.all([
    referenceRecords(req, "cities"),
    referenceRecords(req, "building-types"),
    existingBuildingSlugs(req, rows),
  ]);
  const cityNames = nameIndex(cities);
  const typeNames = nameIndex(types);
  const relevantCities = [
    ...new Set(rows.flatMap((row) => cityNames.get(matchKey(row.city)) ?? [])),
  ];
  const countyIds = [
    ...new Set(relevantCities.flatMap((city) => city.county ?? [])),
  ];
  const countryIds = [
    ...new Set(relevantCities.flatMap((city) => city.country ?? [])),
  ];
  const [counties, countries] = await Promise.all([
    referenceRecords(req, "counties", countyIds),
    referenceRecords(req, "countries", countryIds),
  ]);
  const countiesById = new Map(counties.map((county) => [county.id, county]));
  const countriesById = new Map(
    countries.map((country) => [country.id, country]),
  );
  const seen = { hu: new Map<string, number>(), en: new Map<string, number>() };

  return rows.map((input) => {
    const issues = [...input.issues, ...duplicateIssues(input, existing)];
    const warnings: string[] = [];
    const report: BuildingImportRowReport = {
      row: input.row,
      name: input.name,
      status: "skipped",
      issues,
      warnings,
    };
    const matchingCities = cityNames.get(matchKey(input.city)) ?? [];
    const city = matchingCities.length === 1 ? matchingCities[0] : undefined;
    const county = countiesById.get(city?.county ?? 0);
    const country = countriesById.get(city?.country ?? 0);
    if (input.city && matchingCities.length === 0) {
      issues.push(
        `City "${input.city}" was not found. Enter its existing Hungarian or English name.`,
      );
    }
    if (matchingCities.length > 1) {
      const candidates = matchingCities.map((match) => {
        const county = countiesById.get(match.county ?? 0);
        const country = countriesById.get(match.country ?? 0);
        return (
          [label(match), county && label(county), country && label(country)]
            .filter(Boolean)
            .join(" · ") + ` (#${match.id})`
        );
      });
      issues.push(
        `City "${input.city}" matches multiple records: ${candidates.join("; ")}. Use a unique Hungarian or English name.`,
      );
    }
    if (city && !county)
      issues.push(
        `Cannot infer the county from "${label(city)}". Set the city's county in Payload first.`,
      );
    if (city && !country)
      issues.push(
        `Cannot infer the country from "${label(city)}". Set the city's country in Payload first.`,
      );
    if (city && county && country && county.country !== country.id) {
      issues.push(
        `The city "${label(city)}" points to "${label(country)}", but its county "${label(county)}" points to a different or missing country. Fix the location in Payload.`,
      );
    }
    if (city && county && country) {
      report.location = [city, county, country].map(label).join(" · ");
    }

    const matchedTypes = new Map<number, Relation>();
    for (const name of input.buildingTypes) {
      const matches = typeNames.get(matchKey(name)) ?? [];
      if (matches.length === 0)
        issues.push(
          `Building type "${name}" was not found. Enter its existing Hungarian or English name.`,
        );
      else if (matches.length > 1)
        issues.push(
          `Building type "${name}" matches multiple records. Use a unique Hungarian or English name.`,
        );
      else if (matches[0]) matchedTypes.set(matches[0].id, matches[0]);
    }
    report.buildingTypes = [...matchedTypes.values()].map(label);

    for (const locale of BUILDING_IMPORT_LOCALES) {
      const otherRow = seen[locale].get(input.slugs[locale]);
      if (otherRow !== undefined)
        issues.push(
          `The ${locale.toUpperCase()} name generates the same URL slug as row ${otherRow}.`,
        );
    }

    if (issues.length || !city || !county || !country) return { input, report };
    const draftReferences = [city, county, country, ...matchedTypes.values()]
      .filter((relation) => relation._status === "draft")
      .map(label);
    if (draftReferences.length) {
      warnings.push(
        `Review these draft references before publishing (${draftReferences.join(", ")}).`,
      );
    }
    for (const locale of BUILDING_IMPORT_LOCALES)
      seen[locale].set(input.slugs[locale], input.row);
    report.status = "ready";
    return {
      input,
      report,
      relationships: {
        city: city.id,
        county: county.id,
        country: country.id,
        buildingTypes: [...matchedTypes.keys()],
      },
    };
  });
}
