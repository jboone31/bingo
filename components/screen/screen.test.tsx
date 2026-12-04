// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toast";
import type { RoomSnapshot } from "@/lib/draftRoom/types";
import type { LeagueEvent } from "@/lib/events/types";

const m = vi.hoisted(() => ({
  replace: vi.fn(),
  feed: { events: [] as LeagueEvent[], connection: "live" as string },
  load: vi.fn(),
  loadBoard: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: m.replace, refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock("@/components/realtime/useLeagueEvents", () => ({
  useLeagueEvents: () => m.feed,
}));
vi.mock("./loadDraftEvents", () => ({ loadDraftEvents: m.load }));
vi.mock("./loadBoard", () => ({ loadBoard: m.loadBoard }));

import { DraftRoom } from "@/components/draftRoom/DraftRoom";
import { BigScreen } from "./BigScreen";

const FUTURE = new Date(Date.now() + 60 * 60 * 1000).toISOString();

const ev = (
  seq: number,
  type: string,
  payload: Record<string, unknown>,
): LeagueEvent => ({
  id: `e${seq}`,
  leagueId: "L1",
  seq,
  type,
  payload,
  actorId: null,
  createdAt: "2026-03-01T19:00:00.000Z",
});

function group(
  number: number,
  ids: string[],
  over: Partial<RoomSnapshot["groups"][0]> = {},
) {
  return {
    number,
    order: ids.map((id) => ({ userId: id, name: id.toUpperCase() })),
    nextPick: 1,
    totalPicks: ids.length * 25,
    deadline: FUTURE,
    finished: false,
    picks: [],
    ...over,
  };
}

function snapshot(over: Partial<RoomSnapshot> = {}): RoomSnapshot {
  return {
    lastSeq: 30,
    status: "drafting",
    pickSeconds: 60,
    myGroup: 1,
    groups: [
      group(1, ["me", "sam"]),
      group(2, ["ada", "bo"]),
      group(3, ["cy", "di"]),
    ],
    pool: Array.from({ length: 60 }, (_, i) => ({
      id: `s${i}`,
      text: `Square ${i}`,
      submitter: "",
      category: "",
    })),
    queue: [],
    ...over,
  };
}

const show = (state = snapshot(), view: "all" | number = "all") =>
  render(
    <ToastProvider>
      <BigScreen
        leagueId="L1"
        leagueName="Office 2026"
        viewerId="me"
        initial={state}
        initialView={view}
      />
    </ToastProvider>,
  );

beforeEach(() => {
  m.replace.mockReset();
  m.feed = { events: [], connection: "live" };
  m.load.mockReset().mockResolvedValue([]);
  m.loadBoard.mockReset().mockImplementation(async (_l: string, user: string) =>
    Array.from({ length: 25 }, (_, position) => ({
      position,
      round: position === 12 ? 1 : 2,
      text: `${user} square ${position}`,
      submitter: "",
      category: "",
    })),
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("BigScreen views", () => {
  it("shows every group with its clock, and a combined feed", async () => {
    m.load.mockResolvedValue([
      ev(29, "pick_made", { group: 2, round: 1, name: "Ada", text: "Rain" }),
    ]);
    show();
    for (const n of [1, 2, 3]) {
      expect(
        screen.getByRole("region", { name: `Group ${n}` }),
      ).toBeInTheDocument();
    }
    expect(screen.getAllByRole("timer")).toHaveLength(3);
    expect(
      screen.getByText("All groups", { selector: "p" }),
    ).toBeInTheDocument();
    expect(
      await within(screen.getByRole("region", { name: "Latest" })).findByText(
        "Group 2, round 1: Ada picked \u201cRain\u201d",
      ),
    ).toBeInTheDocument();
    expect(m.load).toHaveBeenCalledWith("L1", null, 12);
  });

  it("shows one group full size, and the selector updates the URL", async () => {
    show(snapshot(), 2);
    expect(screen.getAllByRole("region", { name: /^Group \d$/ })).toHaveLength(
      1,
    );
    expect(screen.getByRole("region", { name: "Group 2" })).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("View"), "all");
    expect(m.replace).toHaveBeenCalledWith("?", { scroll: false });
    await userEvent.selectOptions(screen.getByLabelText("View"), "3");
    expect(m.replace).toHaveBeenLastCalledWith("?group=3", { scroll: false });
    expect(screen.getByRole("region", { name: "Group 3" })).toBeInTheDocument();
  });

  it("always shows the one group of a one-group league, with no selector", () => {
    show(snapshot({ groups: [group(1, ["me", "sam"])] }), "all");
    expect(screen.getByRole("region", { name: "Group 1" })).toBeInTheDocument();
    expect(screen.queryByLabelText("View")).toBeNull();
    expect(screen.queryByRole("region", { name: "Latest" })).toBeNull();
  });

  it("pages through the final grids once complete", async () => {
    const state = snapshot({ status: "in_progress" });
    show(state);
    await userEvent.click(screen.getByRole("button", { name: "Grids" }));
    expect(screen.getByText("The draft is complete")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Boards are ready" }),
    ).toHaveAttribute("href", "/leagues/L1/board");
    expect(screen.getByRole("table")).toHaveTextContent("ME");
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("table")).toHaveTextContent("ADA");
    expect(screen.getByText("Group 2 of 3")).toBeInTheDocument();
    expect(screen.queryAllByRole("timer")).toHaveLength(0);
  });
});

describe("BigScreen display", () => {
  it("hides Fullscreen where it is not supported, and shows it where it is", async () => {
    Object.defineProperty(document, "fullscreenEnabled", {
      value: false,
      configurable: true,
    });
    show();
    expect(screen.queryByRole("button", { name: "Fullscreen" })).toBeNull();
    cleanup();
    Object.defineProperty(document, "fullscreenEnabled", {
      value: true,
      configurable: true,
    });
    const request = vi.fn().mockResolvedValue(undefined);
    document.documentElement.requestFullscreen = request;
    show();
    await userEvent.click(screen.getByRole("button", { name: "Fullscreen" }));
    expect(request).toHaveBeenCalled();
  });

  it("holds a wake lock, and takes it again when the tab becomes visible", async () => {
    const release = vi.fn().mockResolvedValue(undefined);
    const request = vi.fn().mockResolvedValue({ release });
    Object.defineProperty(navigator, "wakeLock", {
      value: { request },
      configurable: true,
    });
    const { unmount } = show();
    await act(async () => {});
    expect(request).toHaveBeenCalledWith("screen");
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(request).toHaveBeenCalledTimes(2);
    unmount();
    expect(release).toHaveBeenCalled();
  });

  it("keeps the card's animation out of reduced motion", () => {
    const css = readFileSync(join(__dirname, "BigScreen.module.css"), "utf8");
    const reduced = css.slice(
      css.indexOf("@media (prefers-reduced-motion: reduce)"),
    );
    expect(reduced).toMatch(/\.moment\s*\{\s*animation:\s*none;/);
  });
});

describe("pick moments", () => {
  it("shows a card for a new pick, never for the snapshot, one after another", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
    m.feed = {
      events: [
        ev(30, "pick_made", { group: 1, name: "Old", text: "Already in" }),
        ev(31, "pick_made", {
          group: 2,
          name: "Ada",
          text: "Rain",
          auto: false,
        }),
        ev(32, "pick_made", { group: 3, name: "Cy", text: "Snow", auto: true }),
      ],
      connection: "live",
    };
    show();
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    const card = () => screen.getByRole("status", { name: "Latest pick" });
    expect(card()).toHaveTextContent("Ada picked");
    expect(screen.getByText("\u201cRain\u201d")).toBeInTheDocument();
    expect(screen.queryByText("Old picked")).toBeNull();
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    expect(card()).toHaveTextContent("Cy picked (auto)");
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    // No card up: the strip shows the latest pick quietly, in the same place.
    expect(screen.queryByText("\u201cSnow\u201d")).toBeNull();
    expect(screen.getByText(/^Last: Cy picked/)).toBeInTheDocument();
  });

  it("shows the pick card in its own strip, never over the page", () => {
    const css = readFileSync(join(__dirname, "BigScreen.module.css"), "utf8");
    const block = (sel: string) => {
      const i = css.indexOf(`${sel} {`);
      return css.slice(i, css.indexOf("}", i));
    };
    expect(block(".moment")).not.toMatch(/position:\s*(fixed|absolute)/);
    expect(css).not.toMatch(/position:\s*fixed/);
  });
});

describe("no scrolling", () => {
  it("fixes the screen to the window and never scrolls", () => {
    const css = readFileSync(join(__dirname, "BigScreen.module.css"), "utf8");
    const screenBlock = css.slice(
      css.indexOf(".screen {"),
      css.indexOf("}", css.indexOf(".screen {")),
    );
    expect(screenBlock).toMatch(/height:\s*100dvh/);
    expect(screenBlock).toMatch(/overflow:\s*hidden/);
    for (const file of ["BigScreen.module.css", "DraftFeed.module.css"]) {
      const text = readFileSync(join(__dirname, file), "utf8");
      expect(text, file).not.toMatch(/overflow(-[xy])?:\s*(auto|scroll)/);
    }
  });

  it("lays out the main area and the strip as separate rows", () => {
    m.feed = { events: [], connection: "live" };
    show(snapshot({ groups: [group(1, ["me", "sam"])] }), "all");
    const main = screen.getByRole("main");
    expect(main.children).toHaveLength(3);
    expect(main.children[2]).toHaveTextContent("Waiting for the next pick");
    expect(
      within(main.children[1] as HTMLElement).getByRole("timer"),
    ).toBeInTheDocument();
  });
});

describe("the room's Feed tab", () => {
  it("lists draft events newest first, filters by group, and shows more", async () => {
    m.load
      .mockResolvedValueOnce(
        Array.from({ length: 100 }, (_, i) =>
          ev(130 - i, "pick_made", {
            group: (i % 3) + 1,
            round: 1,
            name: `P${130 - i}`,
            text: `T${130 - i}`,
          }),
        ),
      )
      .mockResolvedValueOnce([ev(10, "draft_started", { groupCount: 3 })]);
    render(
      <ToastProvider>
        <DraftRoom leagueId="L1" viewerId="me" initial={snapshot()} />
      </ToastProvider>,
    );
    const feed = await screen.findByRole("list", { name: "Draft feed" });
    const items = within(feed).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("P130 picked");
    expect(items).toHaveLength(100);
    await userEvent.selectOptions(screen.getByLabelText("Show"), "2");
    const filtered = within(
      screen.getByRole("list", { name: "Draft feed" }),
    ).getAllByRole("listitem");
    expect(filtered.every((li) => li.textContent?.startsWith("Group 2"))).toBe(
      true,
    );
    await userEvent.selectOptions(screen.getByLabelText("Show"), "all");
    await userEvent.click(screen.getByRole("button", { name: "Show more" }));
    expect(m.load).toHaveBeenLastCalledWith("L1", 31, 100);
    expect(
      await screen.findByText("The draft started with 3 groups"),
    ).toBeInTheDocument();
  });
});

describe("big screen boards", () => {
  it("opens on boards, one player at a time, with Previous, Next and wrap-around", async () => {
    show(snapshot({ status: "in_progress" }));
    const boards = screen.getByRole("region", { name: "Boards" });
    expect(
      await within(boards).findByRole("table", { name: "ME\u2019s board" }),
    ).toHaveTextContent("me square 12");
    expect(within(boards).getByText("1 of 6")).toBeInTheDocument();
    await userEvent.click(
      within(boards).getByRole("button", { name: "Previous" }),
    );
    expect(await within(boards).findByText("6 of 6")).toBeInTheDocument();
    expect(
      await within(boards).findByRole("table", { name: "DI\u2019s board" }),
    ).toBeInTheDocument();
    await userEvent.click(within(boards).getByRole("button", { name: "Next" }));
    expect(within(boards).getByText("1 of 6")).toBeInTheDocument();
  });

  it("moves on every 10 seconds with Auto, and stops when Auto is off", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    show(snapshot({ status: "in_progress" }));
    const boards = screen.getByRole("region", { name: "Boards" });
    await act(async () => {
      vi.advanceTimersByTime(10_000);
    });
    expect(within(boards).getByText("2 of 6")).toBeInTheDocument();
    await act(async () => {
      within(boards).getByLabelText("Auto").click();
    });
    await act(async () => {
      vi.advanceTimersByTime(30_000);
    });
    expect(within(boards).getByText("2 of 6")).toBeInTheDocument();
  });
});
