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
  refresh: vi.fn(),
  feed: { events: [] as LeagueEvent[], connection: "live" as string },
  fromSeq: [] as (number | undefined)[],
  recheck: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: m.refresh, push: vi.fn() }),
}));
vi.mock("@/components/realtime/useLeagueEvents", () => ({
  useLeagueEvents: (_id: string, _initial: unknown, fromSeq?: number) => {
    m.fromSeq.push(fromSeq);
    return { ...m.feed, recheck: m.recheck };
  },
}));

import { DraftRoom } from "./DraftRoom";

const FUTURE = new Date(Date.now() + 60 * 60 * 1000).toISOString();

function snapshot(over: Partial<RoomSnapshot> = {}): RoomSnapshot {
  return {
    lastSeq: 20,
    status: "drafting",
    pickSeconds: 60,
    myGroup: 1,
    groups: [
      {
        number: 1,
        order: [
          { userId: "me", name: "Me" },
          { userId: "sam", name: "Sam" },
        ],
        nextPick: 1,
        totalPicks: 50,
        deadline: FUTURE,
        finished: false,
        picks: [],
      },
      {
        number: 2,
        order: [
          { userId: "ada", name: "Ada" },
          { userId: "bo", name: "Bo" },
        ],
        nextPick: 1,
        totalPicks: 50,
        deadline: FUTURE,
        finished: false,
        picks: [],
      },
    ],
    pool: Array.from({ length: 130 }, (_, i) => ({
      id: `s${i}`,
      text: i === 0 ? "Rain on the parade" : `Square ${i}`,
      submitter: i % 2 ? "Sam" : "Ada",
      category: i % 3 === 0 ? "Sports" : "",
    })),
    queue: ["s1", "s2"],
    ...over,
  };
}

const pickEvent = (
  seq: number,
  payload: Record<string, unknown>,
): LeagueEvent => ({
  id: `e${seq}`,
  leagueId: "L1",
  seq,
  type: "pick_made",
  actorId: null,
  createdAt: "2026-01-01T00:00:00Z",
  payload,
});

const show = (state = snapshot()) =>
  render(
    <ToastProvider>
      <DraftRoom leagueId="L1" viewerId="me" initial={state} />
    </ToastProvider>,
  );
const banner = () => screen.getByRole("region", { name: "Draft status" });

beforeEach(() => {
  m.refresh.mockReset();
  m.feed = { events: [], connection: "live" };
  m.fromSeq = [];
  m.recheck.mockReset();
  document.title = "Bingo Draft";
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("DraftBanner", () => {
  it("shows your turn: accent style, headline, title and one vibration", async () => {
    const vibrate = vi.fn();
    Object.defineProperty(navigator, "vibrate", {
      value: vibrate,
      configurable: true,
    });
    const { rerender } = show();
    expect(banner()).toHaveAttribute("data-turn", "yours");
    expect(banner().className).toMatch(/yours/);
    expect(within(banner()).getByText("Your pick")).toBeInTheDocument();
    await act(async () => {});
    expect(document.title).toMatch(/^Your pick, \d+:\d\d$/);
    expect(vibrate).toHaveBeenCalledTimes(1);
    rerender(
      <ToastProvider>
        <DraftRoom leagueId="L1" viewerId="me" initial={snapshot()} />
      </ToastProvider>,
    );
    await act(async () => {});
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it("shows who is on the clock when it is not you, and up next", () => {
    const state = snapshot();
    render(
      <ToastProvider>
        <DraftRoom leagueId="L1" viewerId="sam" initial={state} />
      </ToastProvider>,
    );
    expect(banner()).toHaveAttribute("data-turn", "next");
    expect(
      within(banner()).getByText("Me is on the clock"),
    ).toBeInTheDocument();
    expect(within(banner()).getByText("You're up next")).toBeInTheDocument();
  });

  it("turns urgent in the last 10 seconds", async () => {
    const soon = new Date(Date.now() + 5000).toISOString();
    const state = snapshot();
    show({
      ...state,
      groups: [{ ...state.groups[0], deadline: soon }, state.groups[1]],
    });
    await act(async () => {});
    expect(banner().className).toMatch(/urgent/);
  });

  it("gives back the page title when your turn passes", async () => {
    show();
    await act(async () => {});
    expect(document.title).toMatch(/^Your pick/);
    m.feed = {
      events: [
        pickEvent(21, {
          group: 1,
          round: 1,
          pickNumber: 1,
          userId: "me",
          submissionId: "s5",
          auto: true,
          next: { pickNumber: 2, userId: "sam", deadline: FUTURE },
        }),
      ],
      connection: "live",
    };
    cleanup();
    show();
    await act(async () => {});
    expect(document.title).toBe("Bingo Draft");
  });

  it("shows the latest pick in your group and a ticker for others", () => {
    const state = snapshot();
    const groups = [
      {
        ...state.groups[0],
        nextPick: 2,
        picks: [
          {
            pickNumber: 1,
            round: 1,
            userId: "me",
            submissionId: "s0",
            auto: true,
          },
        ],
      },
      {
        ...state.groups[1],
        nextPick: 2,
        picks: [
          {
            pickNumber: 1,
            round: 1,
            userId: "ada",
            submissionId: "s3",
            auto: false,
          },
        ],
      },
    ];
    show({ ...state, groups });
    expect(
      within(banner()).getByText(
        "Last: Me picked \u201cRain on the parade\u201d (auto)",
      ),
    ).toBeInTheDocument();
    expect(
      within(banner()).getByRole("list", { name: "Other groups" }),
    ).toHaveTextContent("Group 2: Ada picked \u201cSquare 3\u201d");
  });

  it("stops the bar flashing under reduced motion, and pins nothing but the bar", () => {
    const css = readFileSync(join(__dirname, "DraftRoom.module.css"), "utf8");
    const reduced = css.slice(
      css.indexOf("@media (prefers-reduced-motion: reduce)"),
    );
    expect(reduced).toMatch(/\.turnBar\s*\{\s*animation:\s*none;/);
    expect(css).not.toMatch(/position:\s*sticky/);
    expect(css.match(/position:\s*fixed/g)).toHaveLength(1);
  });

  it("pins a flashing your-turn bar that takes you back to the banner", async () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    show();
    await act(async () => {});
    const bar = screen.getByRole("button", {
      name: /^Your pick, \d+:\d\d\. Go to the draft banner$/,
    });
    expect(bar.className).toMatch(/turnBar/);
    await userEvent.click(bar);
    expect(scrollIntoView).toHaveBeenCalled();
    expect(document.activeElement).toBe(banner());
  });

  it("shows no bar when it is not your turn", () => {
    render(
      <ToastProvider>
        <DraftRoom leagueId="L1" viewerId="sam" initial={snapshot()} />
      </ToastProvider>,
    );
    expect(
      screen.queryByRole("button", { name: /Go to the draft banner/ }),
    ).toBeNull();
  });

  it("turns the bar urgent in the last 10 seconds", async () => {
    const soon = new Date(Date.now() + 5000).toISOString();
    const state = snapshot();
    show({
      ...state,
      groups: [{ ...state.groups[0], deadline: soon }, state.groups[1]],
    });
    await act(async () => {});
    expect(
      screen.getByRole("button", { name: /Go to the draft banner/ }).className,
    ).toMatch(/turnBarUrgent/);
  });

  it("re-reads events right after its nudge, without waiting for Realtime", async () => {
    vi.useFakeTimers({
      toFake: [
        "setTimeout",
        "clearTimeout",
        "setInterval",
        "clearInterval",
        "Date",
      ],
    });
    vi.spyOn(Math, "random").mockReturnValue(0);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ now: Date.now() + 5000, picks: 1 }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const passed = new Date(Date.now() - 1000).toISOString();
    const state = snapshot();
    show({
      ...state,
      groups: [{ ...state.groups[0], deadline: passed }, state.groups[1]],
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).endsWith("/draft/settle"),
      ),
    ).toBe(true);
    expect(m.recheck).toHaveBeenCalled();
  });

  it("starts the feed at the snapshot's event number", () => {
    show();
    expect(m.fromSeq[0]).toBe(20);
  });
});

describe("picking", () => {
  it("drafts from the queue after confirming, with the current pick number", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true }),
    });
    vi.stubGlobal("fetch", fetchMock);
    show();
    await userEvent.click(
      screen.getAllByRole("button", { name: "Draft: Square 1" }).at(-1)!,
    );
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Square 1")).toBeInTheDocument();
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Draft it" }),
    );
    const call = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith("/draft/pick"),
    )!;
    expect(JSON.parse(call[1].body)).toEqual({
      submissionId: "s1",
      pickNumber: 1,
    });
    expect(
      await screen.findByText("You drafted \u201cSquare 1\u201d."),
    ).toBeInTheDocument();
  });

  it("disables Draft when it is not your turn", () => {
    render(
      <ToastProvider>
        <DraftRoom leagueId="L1" viewerId="sam" initial={snapshot()} />
      </ToastProvider>,
    );
    for (const button of screen.getAllByRole("button", { name: /^Draft: / })) {
      expect(button).toBeDisabled();
    }
  });

  it("explains a refusal and re-reads the room", async () => {
    const fetchMock = vi.fn(async (url: string) =>
      url.endsWith("/draft/pick")
        ? {
            ok: false,
            status: 409,
            json: async () => ({ ok: false, reason: "stale_pick" }),
          }
        : {
            ok: true,
            status: 200,
            json: async () => ({ ok: true, snapshot: snapshot() }),
          },
    );
    vi.stubGlobal("fetch", fetchMock);
    show();
    await userEvent.click(
      screen.getAllByRole("button", { name: "Draft: Square 2" }).at(-1)!,
    );
    await userEvent.click(screen.getByRole("button", { name: "Draft it" }));
    expect(
      await screen.findByText(
        "That turn has passed. Showing the latest draft.",
      ),
    ).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).endsWith("/draft/state"),
      ),
    ).toBe(true);
  });
});

describe("pool", () => {
  it("lists available squares a page at a time, and filters in place", async () => {
    show();
    expect(
      screen.getByText("130 squares still available in your group"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Show more (30 left)" }),
    ).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Search"), "rain");
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(
      screen.getByText("1 square still available in your group"),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Rain on the parade").length).toBeGreaterThan(0);
  });

  it("hides squares drafted in your group, and shows where they went on request", async () => {
    const state = snapshot();
    const groups = [
      {
        ...state.groups[0],
        nextPick: 2,
        picks: [
          {
            pickNumber: 1,
            round: 1,
            userId: "me",
            submissionId: "s0",
            auto: false,
          },
        ],
      },
      {
        ...state.groups[1],
        nextPick: 2,
        picks: [
          {
            pickNumber: 1,
            round: 1,
            userId: "ada",
            submissionId: "s0",
            auto: false,
          },
        ],
      },
    ];
    show({ ...state, groups });
    expect(
      screen.getByText("129 squares still available in your group"),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText("Include drafted squares"));
    expect(
      screen.getByText("Taken in your group by Me · Group 2: Ada"),
    ).toBeInTheDocument();
  });
});

describe("live updates", () => {
  it("applies a pick event without fetching: the square leaves the pool and my queue", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    m.feed = {
      events: [
        pickEvent(21, {
          group: 1,
          round: 1,
          pickNumber: 1,
          userId: "me",
          submissionId: "s1",
          auto: false,
          next: { pickNumber: 2, userId: "sam", deadline: FUTURE },
        }),
      ],
      connection: "live",
    };
    show();
    expect(
      screen.getByText("129 squares still available in your group"),
    ).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Queue (1)" })).toBeInTheDocument();
    expect(
      within(banner()).getByText("Sam is on the clock"),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the complete state", () => {
    show(snapshot({ status: "in_progress" }));
    expect(
      within(banner()).getByText("The draft is complete"),
    ).toBeInTheDocument();
    expect(
      within(banner()).getByRole("link", {
        name: "Boards are ready: see your board",
      }),
    ).toBeInTheDocument();
    expect(within(banner()).queryByRole("timer")).toBeNull();
  });
});

describe("picks", () => {
  const midDraft = () => {
    const state = snapshot();
    const groups = [
      {
        ...state.groups[0],
        nextPick: 3,
        picks: [
          {
            pickNumber: 1,
            round: 1,
            userId: "me",
            submissionId: "s4",
            auto: false,
          },
          {
            pickNumber: 2,
            round: 1,
            userId: "sam",
            submissionId: "s5",
            auto: true,
          },
        ],
      },
      state.groups[1],
    ];
    return { ...state, groups };
  };
  const picker = () => screen.getByLabelText("Show picks of");
  it("opens on your own picks, with no table", () => {
    show(midDraft());
    const mine = screen.getByRole("region", { name: "Your picks" });
    expect(within(mine).getByText("Your picks (1 of 25)")).toBeInTheDocument();
    expect(within(mine).getByText("Round 1: Square 4")).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
    expect(picker()).toHaveValue("me");
  });
  it("lists you first, then your group, then the others under dividers", () => {
    show(midDraft());
    const groups = Array.from(picker().querySelectorAll("optgroup")).map(
      (g) => [
        g.label,
        Array.from(g.querySelectorAll("option")).map((o) => o.textContent),
      ],
    );
    expect(groups).toEqual([
      ["Group 1 (yours)", ["Everyone", "Sam"]],
      ["Group 2", ["Everyone", "Ada", "Bo"]],
    ]);
    expect((picker().firstElementChild as HTMLOptionElement).textContent).toBe(
      "You",
    );
  });
  it("shows another player's picks and whose turn it is", async () => {
    show(midDraft());
    await userEvent.selectOptions(picker(), "p:1:sam");
    const sam = screen.getByRole("region", { name: "Sam's picks" });
    expect(within(sam).getByText("Sam's picks (1 of 25)")).toBeInTheDocument();
    expect(within(sam).getByText("Round 1: Square 5")).toBeInTheDocument();
    expect(within(sam).getByText("Round 2: On the clock")).toBeInTheDocument();
  });
  it("says so when a player has not picked yet", async () => {
    show(midDraft());
    await userEvent.selectOptions(picker(), "p:2:bo");
    expect(screen.getByText("No picks yet.")).toBeInTheDocument();
  });
  it("shows everyone in a group as a table and as rounds for narrow screens", async () => {
    show(midDraft());
    await userEvent.selectOptions(picker(), "g:1");
    const rows = within(screen.getByRole("table")).getAllByRole("row");
    expect(rows[1]).toHaveTextContent("Square 4");
    expect(rows[1]).toHaveTextContent("Square 5 (auto)");
    // Pick 3 snakes back to Sam's column in round 2.
    expect(within(rows[2]).getByText("On the clock")).toBeInTheDocument();
    const round2 = screen.getByRole("region", { name: "Round 2" });
    expect(round2).toHaveTextContent("Sam: On the clock");
    const round1 = screen.getByRole("region", { name: "Round 1" });
    expect(round1).toHaveTextContent("Me (you): Square 4");
    expect(round1).toHaveTextContent("Sam: Square 5 (auto)");
    await userEvent.selectOptions(picker(), "g:2");
    expect(screen.getByRole("table")).toHaveTextContent("Ada");
  });
});
describe("room tabs", () => {
  beforeEach(() => window.localStorage.clear());
  const panel = (id: string) => document.getElementById(`panel-${id}`)!;
  it("opens on Pool and shows one panel at a time", async () => {
    show();
    expect(screen.getByRole("tab", { name: "Pool" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(panel("pool")).toHaveAttribute("data-active", "true");
    expect(panel("queue")).toHaveAttribute("data-active", "false");
    await userEvent.click(screen.getByRole("tab", { name: /^Queue/ }));
    expect(panel("queue")).toHaveAttribute("data-active", "true");
    expect(panel("pool")).toHaveAttribute("data-active", "false");
  });
  it("remembers the open tab after a reload", async () => {
    const first = show();
    await userEvent.click(screen.getByRole("tab", { name: "Picks" }));
    first.unmount();
    show();
    expect(screen.getByRole("tab", { name: "Picks" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(panel("picks")).toHaveAttribute("data-active", "true");
  });
  it("ignores a saved value that is not a tab", () => {
    window.localStorage.setItem("bingo.draftRoom.tab", "bogus");
    show();
    expect(panel("pool")).toHaveAttribute("data-active", "true");
  });
  it("uses tabs at every width: no wide layout hides them", () => {
    const css = readFileSync(join(__dirname, "DraftRoom.module.css"), "utf8");
    expect(css).not.toMatch(/\.tabs\s*\{[^}]*display:\s*none/);
    expect(css).not.toMatch(/grid-template-columns:\s*3fr/);
    // The one column may not grow past the screen with a wide table inside it.
    expect(css).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  });
});
