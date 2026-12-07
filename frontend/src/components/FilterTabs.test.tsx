import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FilterTabs } from "./FilterTabs.tsx";

const tabs = [
  { value: "all", label: "All", count: 3 },
  { value: "open", label: "Open", count: 1 },
  { value: "closed", label: "Closed" }, // no count
];

describe("FilterTabs", () => {
  it("shows each label, with its count when there is one", () => {
    render(
      <FilterTabs
        label="Filter alerts"
        tabs={tabs}
        value="all"
        onChange={() => {}}
      />,
    );

    expect(screen.getByRole("button", { name: "All (3)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Closed" })).toBeInTheDocument();
  });

  it("marks only the selected tab as pressed", () => {
    render(
      <FilterTabs
        label="Filter alerts"
        tabs={tabs}
        value="open"
        onChange={() => {}}
      />,
    );

    expect(screen.getByRole("button", { name: "Open (1)" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "All (3)" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("calls onChange with the clicked tab value", async () => {
    const onChange = jest.fn();
    render(
      <FilterTabs
        label="Filter alerts"
        tabs={tabs}
        value="all"
        onChange={onChange}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Closed" }));

    expect(onChange).toHaveBeenCalledWith("closed");
  });
});
