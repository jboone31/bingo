import { ImageResponse } from "next/og";
import {
  BoardImage,
  IMAGE_HEIGHT,
  IMAGE_WIDTH,
} from "@/components/boards/BoardImage";
import { ApiError } from "@/lib/api/errors";
import { handle } from "@/lib/api/handler";
import { parseUuid } from "@/lib/api/ids";
import { fileSlug } from "@/lib/boards/export";
import { readBoardForImage } from "@/lib/boards/results";
import { withTransaction } from "@/lib/db/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/leagues/[leagueId]/board/png?player=<userId>. A board as a 1200 x 1400 PNG,
 * the caller's by default. Members only, once boards exist.
 */
export const GET = handle<
  { leagueId: string; player: string | null },
  { leagueId: string }
>({
  parse: (request, params) => {
    const raw = request.nextUrl.searchParams.get("player");
    return {
      leagueId: parseUuid(params.leagueId),
      player: raw === null || raw === "" ? null : parseUuid(raw),
    };
  },
  run: async ({ user, input }) => {
    const board = await withTransaction((tx) =>
      readBoardForImage(tx, input.leagueId, user.id, input.player ?? user.id),
    );
    if (board === null) throw new ApiError("board_not_found", 404);
    const name = `${fileSlug(board.leagueName, board.playerName)}-board.png`;
    return new ImageResponse(
      <BoardImage
        leagueName={board.leagueName}
        playerName={board.playerName}
        squares={board.squares}
      />,
      {
        width: IMAGE_WIDTH,
        height: IMAGE_HEIGHT,
        headers: {
          "Content-Disposition": `attachment; filename="${name}"`,
          "Cache-Control": "no-store",
        },
      },
    );
  },
});
