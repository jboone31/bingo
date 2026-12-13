import { NextResponse } from "next/server";
import { readJsonObject } from "@/lib/api/body";
import { ApiError } from "@/lib/api/errors";
import { handle } from "@/lib/api/handler";
import { parseUuid } from "@/lib/api/ids";
import { ok } from "@/lib/api/response";
import { withTransaction } from "@/lib/db/server";
import { appendLeagueEvent } from "@/lib/events/append";
import { poolChanged } from "@/lib/events/payload";
import { assertAllowed, lockLeagueForMember } from "@/lib/leagues/guard";
import { dropDuplicates } from "@/lib/pool/duplicates";
import { importCsv } from "@/lib/pool/importCsv";
import { MAX_CSV_BYTES, PREVIEW_ROWS } from "@/lib/pool/limits";
import {
  countSubmissions,
  insertSubmissions,
  listSubmissionTexts,
  recordImport,
} from "@/lib/pool/queries";
import { canAddSubmissions, canEditPool } from "@/lib/pool/rules";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface ImportInput {
  leagueId: string;
  requestId: string;
  csv: string;
  dryRun: boolean;
}

/**
 * POST /api/leagues/[leagueId]/submissions/import: the admin adds a CSV to the pool.
 * All or nothing for problems in the file. Rows whose text is already in the pool, or
 * repeated earlier in the file, are skipped and counted. With `dryRun` it only checks
 * the file and returns a preview.
 */
export const POST = handle<ImportInput, { leagueId: string }>({
  parse: async (request, params) => {
    const body = await readJsonObject(request, ["csv", "requestId", "dryRun"]);
    if (typeof body.csv !== "string") throw new ApiError("invalid_body", 400);
    if (Buffer.byteLength(body.csv, "utf8") > MAX_CSV_BYTES) {
      throw new ApiError("csv_too_large", 413);
    }
    if (body.dryRun !== undefined && typeof body.dryRun !== "boolean") {
      throw new ApiError("invalid_body", 400);
    }
    return {
      leagueId: parseUuid(params.leagueId),
      requestId: parseUuid(body.requestId),
      csv: body.csv,
      dryRun: body.dryRun === true,
    };
  },
  run: async ({ user, input }) =>
    withTransaction(async (tx) => {
      const { league, role } = await lockLeagueForMember(
        tx,
        input.leagueId,
        user.id,
      );
      assertAllowed(canEditPool({ status: league.status, actorRole: role }));

      const result = importCsv(input.csv);
      if (!result.ok) {
        // File problems are plain data about the file, never database text.
        return NextResponse.json(
          {
            ok: false,
            reason: result.reason,
            errors: result.errors,
            totalErrors: result.totalErrors,
          },
          { status: 422 },
        );
      }
      const { rows, skipped } = dropDuplicates(
        result.rows,
        await listSubmissionTexts(tx, input.leagueId),
      );
      const currentCount = await countSubmissions(tx, input.leagueId);
      assertAllowed(
        canAddSubmissions({
          status: league.status,
          actorRole: role,
          currentCount,
          adding: rows.length,
        }),
      );
      if (input.dryRun) {
        return ok({
          rowCount: rows.length,
          skipped,
          preview: rows.slice(0, PREVIEW_ROWS),
        });
      }

      const record = await recordImport(
        tx,
        input.leagueId,
        input.requestId,
        rows.length,
      );
      if (record.existing) {
        return ok({ imported: record.rowCount, alreadyImported: true });
      }
      await insertSubmissions(tx, input.leagueId, record.importId, rows);
      if (rows.length > 0) {
        await appendLeagueEvent(
          tx,
          input.leagueId,
          user.id,
          poolChanged("imported", rows.length),
        );
      }
      return ok({ imported: rows.length, skipped }, 201);
    }),
});
