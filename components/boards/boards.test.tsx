// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

import { BoardCard } from "./BoardCard";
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
