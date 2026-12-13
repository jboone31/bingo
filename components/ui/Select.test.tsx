// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Select } from "./Select";

describe("Select", () => {
  it("is labelled, lists options and changes value", async () => {
    render(
      <Select
        label="Member"
        placeholder="Choose"
        options={[
          { value: "a", label: "Ada" },
          { value: "b", label: "Bob" },
        ]}
      />,
    );
    const select = screen.getByLabelText("Member");
    expect(screen.getAllByRole("option")).toHaveLength(3);
    await userEvent.selectOptions(select, "b");
    expect(select).toHaveValue("b");
  });

  it("draws grouped options under divider headings", async () => {
    render(
      <Select
        label="Show"
        options={[
          { value: "me", label: "You" },
          {
            label: "Group 2",
            options: [
              { value: "g:2", label: "Everyone" },
              { value: "p:2:ada", label: "Ada" },
            ],
          },
        ]}
      />,
    );
    const groups = screen.getAllByRole("group");
    expect(groups).toHaveLength(1);
    expect(groups[0]).toHaveAccessibleName("Group 2");
    await userEvent.selectOptions(screen.getByLabelText("Show"), "p:2:ada");
    expect(screen.getByLabelText("Show")).toHaveValue("p:2:ada");
  });
});
