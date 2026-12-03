import { readJsonObject } from "@/lib/api/body";
import { ApiError } from "@/lib/api/errors";
import { handle } from "@/lib/api/handler";
import { parseUuid } from "@/lib/api/ids";
import { ok } from "@/lib/api/response";
import { withTransaction } from "@/lib/db/server";
import {
  BOT_DELAYS,
  devExpire,
  setDevBotSeconds,
  setDevBots,
  type BotDelay,
} from "@/lib/draft/engine.server";
import { assertDevTools } from "@/lib/dev/gate";
import { lockMySeedLeague } from "@/lib/dev/reset";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ACTIONS = ["expire", "bots_on", "bots_off", "bot_delay"] as const;
type Action = (typeof ACTIONS)[number];

interface Input {
  leagueId: string;
  action: Action;
  seconds: BotDelay;
}

/**
 * POST /api/dev/draft: dev controls for a seed league's draft. `expire` makes every
 * running turn due now; `bots_on` / `bots_off` let seed players pick; `bot_delay`
 * (`seconds`: 0, 3 or 10) makes their turns that long instead of instant. Each
 * settles afterwards. Only seed leagues the caller belongs to.
 */
export const POST = handle<Input>({
  parse: async (request) => {
    assertDevTools();
    const body = await readJsonObject(request, [
      "leagueId",
      "action",
      "seconds",
    ]);
    if (!ACTIONS.includes(body.action as Action)) {
      throw new ApiError("invalid_body", 400);
    }
    const isDelay = body.action === "bot_delay";
    if (isDelay !== Object.hasOwn(body, "seconds")) {
      throw new ApiError("invalid_body", 400);
    }
    if (isDelay && !BOT_DELAYS.includes(body.seconds as BotDelay)) {
      throw new ApiError("invalid_body", 400);
    }
    return {
      leagueId: parseUuid(body.leagueId),
      action: body.action as Action,
      seconds: (isDelay ? body.seconds : 0) as BotDelay,
    };
  },
  run: async ({ user, input }) =>
    withTransaction(async (tx) => {
      if (!(await lockMySeedLeague(tx, user.id, input.leagueId))) {
        throw new ApiError("league_not_found", 404);
      }
      let picks: number;
      if (input.action === "expire") {
        picks = await devExpire(tx, input.leagueId);
      } else if (input.action === "bot_delay") {
        picks = await setDevBotSeconds(tx, input.leagueId, input.seconds);
      } else {
        picks = await setDevBots(
          tx,
          input.leagueId,
          input.action === "bots_on",
        );
      }
      return ok({ picks });
    }),
});
