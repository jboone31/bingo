import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LEAGUE_ID, USER_ID } from "@/test/helpers/leagueRoutes";

const { getSessionUser, withTransaction, readRoomSnapshot } = vi.hoisted(
  () => ({
    getSessionUser: vi.fn(),
    withTransaction: vi.fn(),
    readRoomSnapshot: vi.fn(),
  }),
);
vi.mock("@/lib/auth/session", () => ({ getSessionUser }));
vi.mock("@/lib/db/server", () => ({ withTransaction }));
vi.mock("@/lib/draftRoom/snapshot", () => ({ readRoomSnapshot }));

import { GET } from "./route";

const call = (id = LEAGUE_ID) =>
  GET(new NextRequest("http://localhost/api/x"), {
    params: Promise.resolve({ leagueId: id }),
  });

beforeEach(() => {
  getSessionUser.mockReset().mockResolvedValue({ id: USER_ID, email: null });
  withTransaction
    .mockReset()
    .mockImplementation((fn: (tx: unknown) => unknown) => fn({}));
  readRoomSnapshot.mockReset();
});

describe("GET .../draft/state", () => {
  it("400 for a bad id, 401 signed out", async () => {
    expect((await call("nope")).status).toBe(400);
    getSessionUser.mockResolvedValue(null);
    expect((await call()).status).toBe(401);
    expect(readRoomSnapshot).not.toHaveBeenCalled();
  });

  it("404 for a non-member", async () => {
    readRoomSnapshot.mockResolvedValue(null);
    const res = await call();
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ ok: false, reason: "league_not_found" });
  });

  it("returns the caller's snapshot, never cached", async () => {
    readRoomSnapshot.mockResolvedValue({ lastSeq: 7, groups: [] });
    const res = await call();
    expect(await res.json()).toEqual({
      ok: true,
      snapshot: { lastSeq: 7, groups: [] },
    });
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(readRoomSnapshot).toHaveBeenCalledWith({}, LEAGUE_ID, USER_ID);
  });
});
