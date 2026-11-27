import { ApiError } from "@/lib/api/errors";
import { handle } from "@/lib/api/handler";
import { parseUuid } from "@/lib/api/ids";
import { ok } from "@/lib/api/response";
import { withTransaction } from "@/lib/db/server";
import { readRoomSnapshot } from "@/lib/draftRoom/snapshot";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/leagues/[leagueId]/draft/state. The draft room's snapshot, consistent with
 * the event number it reflects (`lastSeq`). Members only; the queue is the caller's.
 */
export const GET = handle<string, { leagueId: string }>({
  parse: (_request, params) => parseUuid(params.leagueId),
  run: async ({ user, input: leagueId }) => {
    const snapshot = await withTransaction((tx) =>
      readRoomSnapshot(tx, leagueId, user.id),
    );
    if (snapshot === null) throw new ApiError("league_not_found", 404);
    const response = ok({ snapshot });
    response.headers.set("Cache-Control", "no-store");
    return response;
  },
});
