"use client";

import { Button } from "@payloadcms/ui";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  BUILDING_IMPORT_BATCH_SIZE,
  BUILDING_IMPORT_MAX_BYTES,
  BUILDING_IMPORT_MAX_ROWS,
  BUILDING_IMPORT_TEMPLATE,
  type BuildingImportResponse,
} from "@/lib/building-import-format";
import styles from "./building-import.module.css";

type Props = { endpoint: string; buildingsPath: string };

async function submitWorkbook(
  endpoint: string,
  file: File,
  batch?: { rows: number[]; fingerprint: string },
) {
  const form = new FormData();
  form.set("file", file);
  form.set("mode", batch ? "import" : "preview");
  if (batch) {
    form.set("fingerprint", batch.fingerprint);
    form.set("rows", JSON.stringify(batch.rows));
  }
  const response = await fetch(endpoint, { method: "POST", body: form });
  const result = (await response.json().catch(() => null)) as
    | (BuildingImportResponse & { error?: string })
    | null;
  if (!response.ok || !result?.rows)
    throw new Error(
      result?.error ?? "The upload request failed. Please try again.",
    );
  return result;
}

const rowStatus = {
  ready: "Ready",
  skipped: "Skipped",
  created: "Draft created",
};

export function BuildingImportPanel({ endpoint, buildingsPath }: Props) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<BuildingImportResponse | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<"preview" | "import" | null>(null);
  const [progress, setProgress] = useState("");
  const rows = result?.rows ?? [];
  const ready = rows
    .filter((row) => row.status === "ready")
    .map((row) => row.row);
  const created = rows.filter((row) => row.status === "created").length;
  const skipped = rows.filter((row) => row.status === "skipped").length;

  async function preview() {
    if (!file) return;
    setPending("preview");
    setResult(null);
    setError("");
    try {
      setResult(await submitWorkbook(endpoint, file));
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "The workbook could not be previewed.",
      );
    } finally {
      setPending(null);
    }
  }

  async function importDrafts() {
    if (!file || !result || ready.length === 0) return;
    setPending("import");
    setError("");
    let imported = 0;
    try {
      for (
        let offset = 0;
        offset < ready.length;
        offset += BUILDING_IMPORT_BATCH_SIZE
      ) {
        setProgress(
          `Processing rows ${offset + 1}–${Math.min(offset + BUILDING_IMPORT_BATCH_SIZE, ready.length)} of ${ready.length} ready rows…`,
        );
        const batch = await submitWorkbook(endpoint, file, {
          rows: ready.slice(offset, offset + BUILDING_IMPORT_BATCH_SIZE),
          fingerprint: result.fingerprint,
        });
        const updated = new Map(batch.rows.map((row) => [row.row, row]));
        imported += batch.rows.filter((row) => row.status === "created").length;
        setResult(
          (current) =>
            current && {
              ...current,
              rows: current.rows.map((row) => updated.get(row.row) ?? row),
            },
        );
      }
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "The import was interrupted. Try the remaining rows again.",
      );
    } finally {
      setProgress("");
      setPending(null);
      if (imported > 0) router.refresh();
    }
  }

  return (
    <details className={styles.panel}>
      <summary>Bulk upload buildings</summary>
      <div className={styles.content}>
        <p>
          Enter both building names and an existing city and building type in
          English or Hungarian. Add images in the draft editor before
          publishing.
        </p>
        <p>
          <a href={BUILDING_IMPORT_TEMPLATE} download>
            Download the Excel template
          </a>
        </p>
        <div className={styles.controls}>
          <label>
            <span>
              Excel workbook · up to {BUILDING_IMPORT_MAX_ROWS} buildings and 2
              MB
            </span>
            <input
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              disabled={pending !== null}
              onChange={(event) => {
                const next = event.target.files?.[0] ?? null;
                setResult(null);
                const message =
                  next &&
                  (next.size > BUILDING_IMPORT_MAX_BYTES
                    ? "Choose an Excel workbook of 2 MB or less."
                    : !next.name.toLowerCase().endsWith(".xlsx")
                      ? "Choose an .xlsx workbook."
                      : "");
                setError(message || "");
                setFile(message ? null : next);
              }}
            />
          </label>
          <Button
            type="button"
            buttonStyle="secondary"
            disabled={!file || pending !== null}
            onClick={preview}
          >
            {pending === "preview" ? "Checking workbook…" : "Preview workbook"}
          </Button>
        </div>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        {progress && <p role="status">{progress}</p>}

        {result && (
          <>
            <p aria-live="polite">
              {ready.length} ready · {created} drafts created · {skipped}{" "}
              skipped
            </p>
            <div
              className={styles.resultTable}
              tabIndex={0}
              role="region"
              aria-label="Workbook row results"
            >
              <table>
                <thead>
                  <tr>
                    <th scope="col">Excel row</th>
                    <th scope="col">Building</th>
                    <th scope="col">Status</th>
                    <th scope="col">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.row}>
                      <td>{row.row}</td>
                      <td>{row.name || "—"}</td>
                      <td>
                        {row.id ? (
                          <a href={`${buildingsPath}/${row.id}`}>Open draft</a>
                        ) : (
                          rowStatus[row.status]
                        )}
                      </td>
                      <td>
                        {row.location && <div>{row.location}</div>}
                        {!!row.buildingTypes?.length && (
                          <div>{row.buildingTypes.join(" · ")}</div>
                        )}
                        {row.issues.map((issue, index) => (
                          <div key={index} className={styles.error}>
                            {issue}
                          </div>
                        ))}
                        {row.warnings.map((warning, index) => (
                          <div key={index} className={styles.warning}>
                            {warning}
                          </div>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {ready.length > 0 && (
              <Button
                type="button"
                disabled={pending !== null}
                onClick={importDrafts}
              >
                {pending === "import"
                  ? "Creating drafts…"
                  : `Create ${ready.length} ${ready.length === 1 ? "draft" : "drafts"}`}
              </Button>
            )}
          </>
        )}
      </div>
    </details>
  );
}
