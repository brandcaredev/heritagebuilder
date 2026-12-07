import { createHash } from "node:crypto";
import { sql, type PostgresAdapter } from "@payloadcms/db-postgres";
import {
  commitTransaction,
  createLocalReq,
  initTransaction,
  killTransaction,
  type Endpoint,
  type PayloadRequest,
} from "payload";
import { z } from "zod";
import { isAdmin } from "@/access/isAdmin";
import {
  BUILDING_IMPORT_BATCH_SIZE,
  BUILDING_IMPORT_MAX_BYTES,
  type BuildingImportResponse,
  type BuildingImportRowReport,
} from "@/lib/building-import-format";
import {
  checkRows,
  duplicateIssues,
  existingBuildingSlugs,
  type CheckedRow,
} from "./validate";
import { readBuildingWorkbook } from "./workbook";

const selectionSchema = z
  .array(z.number().int().min(2))
  .min(1)
  .max(BUILDING_IMPORT_BATCH_SIZE);

async function createDraft(
  req: PayloadRequest,
  row: CheckedRow,
): Promise<BuildingImportRowReport> {
  const { input, report, relationships } = row;
  if (!relationships) return report;
  const { payload } = req;
  const writeReq = await createLocalReq(
    {
      user: req.user ?? undefined,
      context: { buildingWorkbookImport: true },
    },
    payload,
  );

  try {
    if (!(await initTransaction(writeReq)))
      throw new Error("Building imports require a database transaction.");
    const transactionId = await writeReq.transactionID;
    const transaction = transactionId
      ? (payload.db.sessions?.[transactionId] as
          | PostgresAdapter["sessions"][string]
          | undefined)
      : undefined;
    if (!transaction)
      throw new Error("The building import transaction could not be opened.");

    // Serialize the duplicate check and write across concurrent workbook imports.
    await transaction.db.execute(sql`SELECT pg_advisory_xact_lock(284119, 1)`);
    const conflicts = duplicateIssues(
      input,
      await existingBuildingSlugs(writeReq, [input]),
    );
    if (conflicts.length) {
      await killTransaction(writeReq);
      return { ...report, status: "skipped", issues: conflicts };
    }

    const draft = await payload.create({
      collection: "buildings",
      locale: "hu",
      fallbackLocale: false,
      draft: true,
      overrideAccess: false,
      depth: 0,
      req: writeReq,
      data: { ...input.text.hu, ...relationships, position: input.position },
    });
    await payload.update({
      collection: "buildings",
      id: draft.id,
      locale: "en",
      fallbackLocale: false,
      draft: true,
      overrideAccess: false,
      depth: 0,
      req: writeReq,
      data: input.text.en,
    });
    await commitTransaction(writeReq);
    return { ...report, status: "created", id: draft.id };
  } catch (error) {
    await killTransaction(writeReq);
    payload.logger.error({
      err: error,
      row: input.row,
      msg: "Building draft import failed",
    });
    return {
      ...report,
      status: "skipped",
      issues: ["The draft could not be saved. Check the row and try again."],
    };
  }
}

export const buildingImportEndpoint: Endpoint = {
  path: "/bulk-import",
  method: "post",
  handler: async (req) => {
    if (!req.user)
      return Response.json(
        { error: "Sign in to import buildings." },
        { status: 401 },
      );
    if (!isAdmin(req))
      return Response.json(
        { error: "Only administrators can import buildings." },
        { status: 403 },
      );

    if (
      Number(req.headers.get("content-length")) >
      BUILDING_IMPORT_MAX_BYTES + 16 * 1024
    ) {
      return Response.json(
        { error: "Choose an Excel workbook of 2 MB or less." },
        { status: 413 },
      );
    }
    let form: FormData | undefined;
    try {
      form = await req.formData?.();
    } catch {
      return Response.json(
        { error: "The upload could not be read. Choose an .xlsx workbook." },
        { status: 400 },
      );
    }
    const file = form?.get("file");
    const mode = form?.get("mode");
    if (
      !(file instanceof File) ||
      !file.name.toLowerCase().endsWith(".xlsx") ||
      (mode !== "preview" && mode !== "import")
    ) {
      return Response.json(
        { error: "Choose an .xlsx workbook to preview or import." },
        { status: 400 },
      );
    }
    if (file.size > BUILDING_IMPORT_MAX_BYTES) {
      return Response.json(
        { error: "Choose an Excel workbook of 2 MB or less." },
        { status: 413 },
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const fingerprint = createHash("sha256").update(bytes).digest("hex");
    let selection: number[] | undefined;
    if (mode === "import") {
      if (form?.get("fingerprint") !== fingerprint) {
        return Response.json(
          { error: "The workbook changed. Preview it again before importing." },
          { status: 409 },
        );
      }
      const selectedRows = form?.get("rows");
      try {
        selection = selectionSchema.parse(
          typeof selectedRows === "string" ? JSON.parse(selectedRows) : null,
        );
      } catch {
        return Response.json(
          { error: "Select a valid group of rows to import." },
          { status: 400 },
        );
      }
    }

    let rows;
    try {
      rows = await readBuildingWorkbook(bytes);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "The workbook could not be read.";
      return Response.json({ error: message }, { status: 422 });
    }
    if (selection) {
      const selectedRows = new Set(selection);
      rows = rows.filter((row) => selectedRows.has(row.row));
      if (rows.length !== selectedRows.size) {
        return Response.json(
          {
            error:
              "Some selected rows are missing. Preview the workbook again.",
          },
          { status: 400 },
        );
      }
    }
    try {
      const checked = await checkRows(req, rows);
      const reports: BuildingImportRowReport[] = [];
      for (const row of checked)
        reports.push(
          mode === "import" ? await createDraft(req, row) : row.report,
        );
      return Response.json({
        rows: reports,
        fingerprint,
      } satisfies BuildingImportResponse);
    } catch (error) {
      req.payload.logger.error({
        err: error,
        msg: "Building workbook validation failed",
      });
      return Response.json(
        {
          error:
            "The workbook could not be checked against Payload. Please try again.",
        },
        { status: 500 },
      );
    }
  },
};
