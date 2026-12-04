import { ApiError } from "@/lib/api/errors";
import { handle } from "@/lib/api/handler";
import { parseUuid } from "@/lib/api/ids";
import { fileSlug, resultsCsv } from "@/lib/boards/export";
import { readResults } from "@/lib/boards/results";
import { withTransaction } from "@/lib/db/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/leagues/[leagueId]/results.csv. Every pick and every square drafted in no
 * group, as CSV. Members only, once boards exist. Starts with a byte-order mark so
 * spreadsheet apps read accents correctly.
 */
export const GET = handle<string, { leagueId: string }>({
  parse: (_request, params) => parseUuid(params.leagueId),
  run: async ({ user, input: leagueId }) => {
    const results = await withTransaction((tx) =>
      readResults(tx, leagueId, user.id),
    );
    if (results === null) throw new ApiError("board_not_found", 404);
    const name = `${fileSlug(results.leagueName)}-draft-results.csv`;
    return new Response(`\uFEFF${resultsCsv(results.input)}\n`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${name}"`,
        "Cache-Control": "no-store",
      },
    });
  },
});
