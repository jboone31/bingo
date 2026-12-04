// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toast";

const m = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  getLeague: vi.fn(),
  listMembers: vi.fn(),
}));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: m.getSessionUser }));
vi.mock("@/lib/leagues/read", () => ({
  getLeague: m.getLeague,
  listMembers: m.listMembers,
}));
vi.mock("@/lib/pool/read", () => ({ countPool: async () => 125 }));
vi.mock("@/lib/queue/read", () => ({ countQueue: async () => 3 }));
vi.mock("@/lib/events/read", () => ({ getRecentEvents: async () => [] }));
vi.mock("@/lib/draft/read", () => ({
  getDraftGroups: async () => [],
  getDraftStatus: async () => [],
}));
vi.mock("@/lib/env", () => ({ isDevToolsEnabled: () => false }));
vi.mock("@/components/realtime/useLeagueEvents", () => ({
  useLeagueEvents: () => ({
    events: [],
    connection: "live",
    recheck: () => {},
  }),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}));

import LeagueOverviewPage from "./page";

const league = (status: string) => ({
  id: "L1",
  name: "Office",
  status,
  draftAt: null,
  joinCode: "K7P2QX9M",
  groupCount: 1,
  pickSeconds: 60,
  draftStartedAt: null,
  draftCompletedAt: null,
  seedScenario: null,
  devBots: false,
  devBotSeconds: 0,
});

const show = async () =>
  render(
    <ToastProvider>
      {await LeagueOverviewPage({
        params: Promise.resolve({ leagueId: "L1" }),
      })}
    </ToastProvider>,
  );

beforeEach(() => {
  m.getSessionUser.mockReset().mockResolvedValue({ id: "me", email: null });
  m.listMembers
    .mockReset()
    .mockResolvedValue([{ userId: "me", displayName: "Me", role: "admin" }]);
});

describe("league overview buttons", () => {
  it("leads to the draft room while drafting", async () => {
    m.getLeague.mockResolvedValue(league("drafting"));
    await show();
    expect(
      screen.getByRole("link", { name: "Go to the draft room" }),
    ).toHaveAttribute("href", "/leagues/L1/draft");
    expect(screen.queryByRole("link", { name: "See the boards" })).toBeNull();
    expect(
      screen.getByRole("link", { name: "Big screen" }),
    ).toBeInTheDocument();
  });

  it("leads to the boards after the draft, with the room as draft results", async () => {
    m.getLeague.mockResolvedValue(league("in_progress"));
    await show();
    expect(
      screen.getByRole("link", { name: "See the boards" }),
    ).toHaveAttribute("href", "/leagues/L1/board");
    expect(screen.getByRole("link", { name: "Draft results" })).toHaveAttribute(
      "href",
      "/leagues/L1/draft",
    );
    expect(
      screen.queryByRole("link", { name: "Go to the draft room" }),
    ).toBeNull();
  });

  it("shows neither before the start", async () => {
    m.getLeague.mockResolvedValue(league("pre_draft"));
    await show();
    expect(
      screen.queryByRole("link", { name: "Go to the draft room" }),
    ).toBeNull();
    expect(screen.queryByRole("link", { name: "See the boards" })).toBeNull();
  });
});
