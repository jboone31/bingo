// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

import { BoardCard } from "./BoardCard";
import { BoardHeader } from "./BoardHeader";
import { PlayerSelect } from "./PlayerSelect";

const squares = Array.from({ length: 25 }, (_, position) => ({
  position,
  // Round 1 at the center, the rest in position order.
  round: position === 12 ? 1 : position < 12 ? position + 2 : position + 1,
  text: position === 12 ? "First pick" : `Square at ${position}`,
  submitter: "",
  category: "",
}));

describe("BoardCard", () => {
  it("renders 5 rows of 5 with the round-1 pick in the center", () => {
    render(<BoardCard squares={squares} owner="Your board" />);
    const table = screen.getByRole("table", { name: "Your board" });
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(6);
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((h) => h.textContent),
    ).toEqual(["B", "I", "N", "G", "O"]);
    const cells = within(rows[3]).getAllByRole("cell");
    expect(cells).toHaveLength(5);
    expect(cells[2]).toHaveTextContent("First pick");
    expect(cells[2]).toHaveTextContent("Center · round 1");
    expect(within(rows[1]).getAllByRole("cell")[0]).toHaveTextContent(
      "Square at 0",
    );
    expect(within(rows[1]).getAllByRole("cell")[0]).toHaveTextContent(
      "Round 2",
    );
  });
});

describe("PlayerSelect", () => {
  it("puts the chosen player in the URL, and the viewer as no parameter", async () => {
    render(
      <PlayerSelect
        viewerId="me"
        value="me"
        players={[
          { userId: "me", displayName: "Me" },
          { userId: "sam", displayName: "Sam" },
        ]}
      />,
    );
    expect(
      screen.getByRole("option", { name: "Me (you)" }),
    ).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Board"), "sam");
    expect(replace).toHaveBeenLastCalledWith("?player=sam", { scroll: false });
    await userEvent.selectOptions(screen.getByLabelText("Board"), "me");
    expect(replace).toHaveBeenLastCalledWith("?", { scroll: false });
  });
});

describe("BoardCard text sizes", () => {
  it("steps text down for long squares", () => {
    const sized = squares.map((s, i) => ({
      ...s,
      text:
        i === 0 ? "x".repeat(30) : i === 1 ? "x".repeat(80) : "x".repeat(150),
    }));
    render(<BoardCard squares={sized} owner="Sized" />);
    const cells = within(
      screen.getByRole("table", { name: "Sized" }),
    ).getAllByRole("cell");
    const textClass = (i: number) => cells[i].querySelector("span")!.className;
    expect(textClass(0)).toMatch(/lg/);
    expect(textClass(1)).toMatch(/md/);
    expect(textClass(2)).toMatch(/sm/);
  });
});

describe("BoardHeader", () => {
  it("downloads this board's PNG and the league's CSV", () => {
    const { unmount } = render(
      <BoardHeader
        leagueId="L1"
        leagueName="Office"
        playerName="Me"
        playerId="me"
        isViewer
      />,
    );
    expect(screen.getByText("Me (you)")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Download PNG" })).toHaveAttribute(
      "href",
      "/api/leagues/L1/board/png",
    );
    expect(screen.getByRole("link", { name: "Download PNG" })).toHaveAttribute(
      "download",
    );
    expect(screen.getByRole("link", { name: "Download CSV" })).toHaveAttribute(
      "href",
      "/api/leagues/L1/results.csv",
    );
    unmount();
    render(
      <BoardHeader
        leagueId="L1"
        leagueName="Office"
        playerName="Sam"
        playerId="sam"
        isViewer={false}
      />,
    );
    expect(screen.getByRole("link", { name: "Download PNG" })).toHaveAttribute(
      "href",
      "/api/leagues/L1/board/png?player=sam",
    );
  });
});
