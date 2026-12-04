import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LEAGUE_ID, USER_ID } from "@/test/helpers/leagueRoutes";

const m = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  withTransaction: vi.fn(),
  readResults: vi.fn(),
  readBoardForImage: vi.fn(),
}));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: m.getSessionUser }));
vi.mock("@/lib/db/server", () => ({ withTransaction: m.withTransaction }));
vi.mock("@/lib/boards/results", () => ({
  readResults: m.readResults,
  readBoardForImage: m.readBoardForImage,
}));

import { GET as png } from "../board/png/route";
import { GET as csv } from "./route";

const ctx = (id = LEAGUE_ID) => ({ params: Promise.resolve({ leagueId: id }) });
const req = (q = "") => new NextRequest(`http://localhost/api/x${q}`);
const OTHER = "33333333-3333-4333-8333-333333333333";

beforeEach(() => {
  for (const fn of Object.values(m)) fn.mockReset();
  m.getSessionUser.mockResolvedValue({ id: USER_ID, email: null });
  m.withTransaction.mockImplementation((fn: (tx: unknown) => unknown) =>
    fn({}),
  );
});

describe("GET .../results.csv", () => {
  it("returns the CSV as a download, with a BOM and no caching", async () => {
    m.readResults.mockResolvedValue({
      leagueName: "Office 2026",
      input: {
        groups: [{ number: 1, members: [{ userId: "a", name: "Ada" }] }],
        picks: [],
        positions: new Map(),
        pool: [{ id: "s1", text: "=1+1", submitter: "", category: "" }],
      },
    });
    const res = await csv(req(), ctx());
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("Content-Disposition")).toBe(
      'attachment; filename="office-2026-draft-results.csv"',
    );
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = new TextDecoder().decode(bytes.slice(3));
    expect(text.split("\n")[0]).toBe(
      "status,group,round,pick,player,square,submitter,category,auto,board_row,board_column,picked_at",
    );
    expect(text).toContain("undrafted,,,,,'=1+1");
    expect(m.readResults).toHaveBeenCalledWith({}, LEAGUE_ID, USER_ID);
  });

  it("is 404 without boards or membership, 401 signed out, 400 for a bad id", async () => {
    m.readResults.mockResolvedValue(null);
    expect((await csv(req(), ctx())).status).toBe(404);
    expect((await csv(req(), ctx("nope"))).status).toBe(400);
    m.getSessionUser.mockResolvedValue(null);
    expect((await csv(req(), ctx())).status).toBe(401);
  });
});

describe("GET .../board/png", () => {
  const board = {
    leagueName: "Office 2026",
    playerName: "Sam",
    squares: Array.from({ length: 25 }, (_, position) => ({
      position,
      round: position === 12 ? 1 : 2,
      text: position === 3 ? "x".repeat(200) : `Square ${position}`,
    })),
  };

  it("renders a PNG download of the caller's board", async () => {
    m.readBoardForImage.mockResolvedValue(board);
    const res = await png(req(), ctx());
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("Content-Disposition")).toBe(
      'attachment; filename="office-2026-sam-board.png"',
    );
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect([...bytes.slice(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    expect(m.readBoardForImage).toHaveBeenCalledWith(
      {},
      LEAGUE_ID,
      USER_ID,
      USER_ID,
    );
  }, 30_000);

  it("reads another player's board, and refuses a bad id or a missing board", async () => {
    m.readBoardForImage.mockResolvedValue(null);
    expect((await png(req(`?player=${OTHER}`), ctx())).status).toBe(404);
    expect(m.readBoardForImage).toHaveBeenCalledWith(
      {},
      LEAGUE_ID,
      USER_ID,
      OTHER,
    );
    expect((await png(req("?player=nope"), ctx())).status).toBe(400);
  });
});
