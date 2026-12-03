import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";

const m = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  withTransaction: vi.fn(),
  assertDevTools: vi.fn(),
  seedScenario: vi.fn(),
  resetMine: vi.fn(),
  resetAll: vi.fn(),
  resetOne: vi.fn(),
  lockMySeedLeague: vi.fn(),
  devExpire: vi.fn(),
  setDevBots: vi.fn(),
  setDevBotSeconds: vi.fn(),
  actAs: vi.fn(),
}));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: m.getSessionUser }));
vi.mock("@/lib/db/server", () => ({ withTransaction: m.withTransaction }));
vi.mock("@/lib/dev/gate", () => ({ assertDevTools: m.assertDevTools }));
vi.mock("@/lib/dev/seedScenario", () => ({ seedScenario: m.seedScenario }));
vi.mock("@/lib/dev/reset", () => ({
  resetMine: m.resetMine,
  resetAll: m.resetAll,
  resetOne: m.resetOne,
  lockMySeedLeague: m.lockMySeedLeague,
}));
vi.mock("@/lib/draft/engine.server", () => ({
  BOT_DELAYS: [0, 3, 10],
  devExpire: m.devExpire,
  setDevBots: m.setDevBots,
  setDevBotSeconds: m.setDevBotSeconds,
}));
vi.mock("@/lib/dev/actAs", () => ({ actAs: m.actAs }));

import { POST as actAsPost } from "./act-as/route";
import { POST as draftPost } from "./draft/route";
import { POST as resetPost } from "./reset/route";
import { POST as seedPost } from "./seed/route";

const USER = "22222222-2222-4222-8222-222222222222";
const TARGET = "33333333-3333-4333-8333-333333333333";
const ctx = { params: Promise.resolve({}) };
const req = (body: unknown) =>
  new NextRequest("http://localhost/api/dev/x", {
    method: "POST",
    body: JSON.stringify(body),
  });

const routes = [
  ["seed", seedPost, { scenario: "league_empty" }],
  ["reset", resetPost, { scope: "mine" }],
  ["act-as", actAsPost, { userId: TARGET }],
  [
    "draft",
    draftPost,
    { leagueId: "11111111-1111-4111-8111-111111111111", action: "expire" },
  ],
] as const;

beforeEach(() => {
  for (const fn of Object.values(m)) fn.mockReset();
  m.getSessionUser.mockResolvedValue({ id: USER, email: null });
  m.withTransaction.mockImplementation((fn: (tx: unknown) => unknown) =>
    fn({}),
  );
  m.assertDevTools.mockImplementation(() => undefined);
});

describe.each(routes)("POST /api/dev/%s", (_name, post, body) => {
  it("is a 404 with no other effect when dev tools are off", async () => {
    m.assertDevTools.mockImplementation(() => {
      throw new ApiError("not_found", 404);
    });
    const res = await post(req(body), ctx);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ ok: false, reason: "not_found" });
    expect(m.getSessionUser).not.toHaveBeenCalled();
    expect(m.seedScenario).not.toHaveBeenCalled();
    expect(m.resetAll).not.toHaveBeenCalled();
    expect(m.actAs).not.toHaveBeenCalled();
    expect(m.devExpire).not.toHaveBeenCalled();
  });

  it("is 401 when signed out", async () => {
    m.getSessionUser.mockResolvedValue(null);
    expect((await post(req(body), ctx)).status).toBe(401);
  });

  it("is 400 for a body with unknown keys", async () => {
    expect((await post(req({ ...body, extra: 1 }), ctx)).status).toBe(400);
  });

  it("hides unexpected errors", async () => {
    m.seedScenario.mockRejectedValue(new Error("service key leaked"));
    m.withTransaction.mockRejectedValue(new Error("service key leaked"));
    m.resetAll.mockRejectedValue(new Error("service key leaked"));
    m.resetOne.mockRejectedValue(new Error("service key leaked"));
    m.actAs.mockRejectedValue(new Error("service key leaked"));
    m.lockMySeedLeague.mockRejectedValue(new Error("service key leaked"));
    const res = await post(req(body), ctx);
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("leaked");
  });
});

describe("seed", () => {
  it("rejects an unknown scenario before doing anything", async () => {
    const res = await seedPost(req({ scenario: "nope" }), ctx);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ ok: false, reason: "invalid_scenario" });
    expect(m.seedScenario).not.toHaveBeenCalled();
  });

  it("builds the scenario for the signed-in user", async () => {
    m.seedScenario.mockResolvedValue("L1");
    const res = await seedPost(req({ scenario: "member_view" }), ctx);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true, leagueId: "L1" });
    expect(m.seedScenario).toHaveBeenCalledWith(USER, "member_view");
  });
});

describe("reset", () => {
  it("rejects a bad scope", async () => {
    expect((await resetPost(req({ scope: "everything" }), ctx)).status).toBe(
      400,
    );
  });

  it("resets only the caller's seed leagues for scope mine", async () => {
    m.resetMine.mockResolvedValue(2);
    const res = await resetPost(req({ scope: "mine" }), ctx);
    expect(await res.json()).toEqual({ ok: true, leagues: 2, users: 0 });
    expect(m.resetMine).toHaveBeenCalledWith({}, USER);
    expect(m.resetAll).not.toHaveBeenCalled();
  });

  it("deletes one of the caller's seed leagues for scope league", async () => {
    m.resetOne.mockResolvedValue(true);
    const LEAGUE = "11111111-1111-4111-8111-111111111111";
    const res = await resetPost(
      req({ scope: "league", leagueId: LEAGUE }),
      ctx,
    );
    expect(await res.json()).toEqual({ ok: true, leagues: 1, users: 0 });
    expect(m.resetOne).toHaveBeenCalledWith({}, USER, LEAGUE);
    expect(m.resetMine).not.toHaveBeenCalled();
    expect(m.resetAll).not.toHaveBeenCalled();
  });

  it("is 404 when that league is not one of the caller's seed leagues", async () => {
    m.resetOne.mockResolvedValue(false);
    const res = await resetPost(
      req({
        scope: "league",
        leagueId: "11111111-1111-4111-8111-111111111111",
      }),
      ctx,
    );
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ ok: false, reason: "league_not_found" });
  });

  it.each([
    ["a missing league id", { scope: "league" }],
    ["a bad league id", { scope: "league", leagueId: "nope" }],
    ["a league id with another scope", { scope: "mine", leagueId: "x" }],
  ])("is 400 for %s", async (_label, body) => {
    expect((await resetPost(req(body), ctx)).status).toBe(400);
    expect(m.resetOne).not.toHaveBeenCalled();
    expect(m.resetMine).not.toHaveBeenCalled();
  });

  it("resets all seed data for scope all", async () => {
    m.resetAll.mockResolvedValue({ leagues: 3, users: 12 });
    const res = await resetPost(req({ scope: "all" }), ctx);
    expect(await res.json()).toEqual({ ok: true, leagues: 3, users: 12 });
  });
});

describe("act-as", () => {
  it("rejects a bad user id", async () => {
    expect((await actAsPost(req({ userId: "x" }), ctx)).status).toBe(400);
    expect(m.actAs).not.toHaveBeenCalled();
  });

  it("is 404 when the target is not a seed user", async () => {
    m.actAs.mockResolvedValue(false);
    const res = await actAsPost(req({ userId: TARGET }), ctx);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ ok: false, reason: "not_found" });
  });

  it("switches for a seed user", async () => {
    m.actAs.mockResolvedValue(true);
    const res = await actAsPost(req({ userId: TARGET }), ctx);
    expect(await res.json()).toEqual({ ok: true });
    expect(m.actAs).toHaveBeenCalledWith(TARGET);
  });
});

describe("draft", () => {
  const LEAGUE = "11111111-1111-4111-8111-111111111111";
  it.each([
    ["an unknown action", { leagueId: LEAGUE, action: "pick" }],
    ["a bad league id", { leagueId: "nope", action: "expire" }],
  ])("is 400 for %s", async (_label, body) => {
    expect((await draftPost(req(body), ctx)).status).toBe(400);
  });

  it("is 404 for a league that is not one of your seed leagues", async () => {
    m.lockMySeedLeague.mockResolvedValue(false);
    const res = await draftPost(
      req({ leagueId: LEAGUE, action: "expire" }),
      ctx,
    );
    expect(res.status).toBe(404);
    expect(m.devExpire).not.toHaveBeenCalled();
  });

  it("expires turns and turns bots on and off", async () => {
    m.lockMySeedLeague.mockResolvedValue(true);
    m.devExpire.mockResolvedValue(3);
    m.setDevBots.mockResolvedValue(0);
    expect(
      await (
        await draftPost(req({ leagueId: LEAGUE, action: "expire" }), ctx)
      ).json(),
    ).toEqual({ ok: true, picks: 3 });
    expect(m.lockMySeedLeague).toHaveBeenCalledWith({}, USER, LEAGUE);
    await draftPost(req({ leagueId: LEAGUE, action: "bots_on" }), ctx);
    expect(m.setDevBots).toHaveBeenLastCalledWith({}, LEAGUE, true);
    await draftPost(req({ leagueId: LEAGUE, action: "bots_off" }), ctx);
    expect(m.setDevBots).toHaveBeenLastCalledWith({}, LEAGUE, false);
  });

  it("sets the bot delay to 0, 3 or 10 seconds only", async () => {
    m.lockMySeedLeague.mockResolvedValue(true);
    m.setDevBotSeconds.mockResolvedValue(0);
    const res = await draftPost(
      req({ leagueId: LEAGUE, action: "bot_delay", seconds: 3 }),
      ctx,
    );
    expect(res.status).toBe(200);
    expect(m.setDevBotSeconds).toHaveBeenCalledWith({}, LEAGUE, 3);
    for (const body of [
      { leagueId: LEAGUE, action: "bot_delay", seconds: 5 },
      { leagueId: LEAGUE, action: "bot_delay" },
      { leagueId: LEAGUE, action: "expire", seconds: 3 },
    ]) {
      expect((await draftPost(req(body), ctx)).status).toBe(400);
    }
  });
});
