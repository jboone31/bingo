// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  getLeague: vi.fn(),
  listMembers: vi.fn(),
  getBoard: vi.fn(),
  getBoardOwners: vi.fn(),
}));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: m.getSessionUser }));
vi.mock("@/lib/leagues/read", () => ({
  getLeague: m.getLeague,
  listMembers: m.listMembers,
}));
vi.mock("@/lib/boards/read", () => ({
  getBoard: m.getBoard,
  getBoardOwners: m.getBoardOwners,
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  useRouter: () => ({ replace: vi.fn() }),
}));

import BoardPage from "./page";

const squares = (label: string) =>
  Array.from({ length: 25 }, (_, position) => ({
    position,
    round: position === 12 ? 1 : 2,
    text: `${label} ${position}`,
    submitter: "",
    category: "",
  }));

const show = async (player?: string) =>
  render(
    await BoardPage({
      params: Promise.resolve({ leagueId: "L1" }),
      searchParams: Promise.resolve(player ? { player } : {}),
    }),
  );

beforeEach(() => {
  m.getSessionUser.mockReset().mockResolvedValue({ id: "me", email: null });
  m.getLeague
    .mockReset()
    .mockResolvedValue({ id: "L1", name: "Office", status: "in_progress" });
  m.listMembers.mockReset().mockResolvedValue([
    { userId: "me", displayName: "Me", role: "admin" },
    { userId: "sam", displayName: "Sam", role: "member" },
  ]);
  m.getBoardOwners.mockReset().mockResolvedValue(new Set(["me", "sam"]));
  m.getBoard
    .mockReset()
    .mockImplementation(async (_l: string, user: string) =>
      squares(user === "me" ? "Mine" : "Sams"),
    );
});

describe("board page", () => {
  it("shows your board by default", async () => {
    await show();
    expect(screen.getByRole("table", { name: "Your board" })).toHaveTextContent(
      "Mine 12",
    );
    expect(m.getBoard).toHaveBeenCalledWith("L1", "me");
  });

  it("shows another player's board from the URL, and falls back for an unknown one", async () => {
    await show("sam");
    expect(
      screen.getByRole("table", { name: "Sam\u2019s board" }),
    ).toBeInTheDocument();
    await show("nobody");
    expect(m.getBoard).toHaveBeenLastCalledWith("L1", "me");
  });

  it("says boards are not ready before the end, with the room link while drafting", async () => {
    m.getLeague.mockResolvedValue({
      id: "L1",
      name: "Office",
      status: "drafting",
    });
    await show();
    expect(screen.getByText("Boards are not ready yet")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Go to the draft room" }),
    ).toHaveAttribute("href", "/leagues/L1/draft");
    expect(m.getBoard).not.toHaveBeenCalled();
  });

  it("is not found for a non-member", async () => {
    m.listMembers.mockResolvedValue([
      { userId: "sam", displayName: "Sam", role: "admin" },
    ]);
    await expect(show()).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
