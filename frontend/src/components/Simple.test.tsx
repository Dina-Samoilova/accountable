import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { Button } from "./Button";
import { Chip } from "./Chip";
import { EmptyState } from "./EmptyState";
import { PageHeader } from "./PageHeader";
import { Panel } from "./Panel";
import { SearchBox } from "./SearchBox";
import { Tabs } from "./Tabs";

describe("Button", () => {
  it("is a plain button unless told otherwise, and shows its icon and label", () => {
    render(<Button icon={<svg data-testid="icon" />}>Save</Button>);
    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toHaveAttribute("type", "button");
    expect(screen.getByTestId("icon")).toBeInTheDocument();
  });

  it("can submit a form", () => {
    render(<Button type="submit">Go</Button>);
    expect(screen.getByRole("button", { name: "Go" })).toHaveAttribute("type", "submit");
  });

  it("calls onClick", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Click</Button>);
    await userEvent.click(screen.getByRole("button", { name: "Click" }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe("Chip", () => {
  it("shows its text and a title", () => {
    render(
      <Chip tint="#eee" title="Hello">
        Won
      </Chip>,
    );
    expect(screen.getByTitle("Hello")).toHaveTextContent("Won");
  });

  it("draws a dot only when given a dot colour", () => {
    const { container, rerender } = render(<Chip tint="#eee">Plain</Chip>);
    expect(container.querySelectorAll("span span")).toHaveLength(0);
    rerender(
      <Chip tint="#eee" dot="red">
        Dotted
      </Chip>,
    );
    expect(container.querySelectorAll("span span")).toHaveLength(1);
  });
});

describe("EmptyState", () => {
  it("shows the text and runs the action", async () => {
    const onAction = vi.fn();
    render(<EmptyState text="Nothing here" actionLabel="Add one" onAction={onAction} />);
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add one" }));
    expect(onAction).toHaveBeenCalledOnce();
  });

  it("has no button without an action", () => {
    render(<EmptyState text="Nothing here" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("PageHeader", () => {
  it("shows the title, hint and actions", () => {
    render(
      <PageHeader title="Deals" hint="All of them">
        <button>New</button>
      </PageHeader>,
    );
    expect(screen.getByRole("heading", { name: "Deals" })).toBeInTheDocument();
    expect(screen.getByText("All of them")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New" })).toBeInTheDocument();
  });

  it("leaves out the hint when there is none", () => {
    render(<PageHeader title="Deals" />);
    expect(screen.getByRole("heading", { name: "Deals" })).toBeInTheDocument();
    expect(screen.queryByText("All of them")).not.toBeInTheDocument();
  });
});

describe("Panel", () => {
  it("shows a header with title, hint and actions", () => {
    render(
      <Panel title="Recent" hint="Last week" actions={<button>More</button>}>
        <p>Body</p>
      </Panel>,
    );
    expect(screen.getByRole("heading", { name: "Recent" })).toBeInTheDocument();
    expect(screen.getByText("Last week")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "More" })).toBeInTheDocument();
    expect(screen.getByText("Body")).toBeInTheDocument();
  });

  it("has no header without a title, hint or actions", () => {
    render(
      <Panel flush className="extra">
        <p>Body</p>
      </Panel>,
    );
    expect(screen.queryByRole("banner")).not.toBeInTheDocument();
    expect(screen.getByText("Body")).toBeInTheDocument();
  });
});

describe("SearchBox", () => {
  it("reports what is typed", async () => {
    const onChange = vi.fn();
    render(<SearchBox value="" onChange={onChange} label="Filter deals" />);
    await userEvent.type(screen.getByRole("searchbox", { name: "Filter deals" }), "a");
    expect(onChange).toHaveBeenCalledWith("a");
  });

  it("shows its value, and its label as the placeholder too", () => {
    render(<SearchBox value="acme" onChange={() => {}} label="Filter deals" />);
    const box = screen.getByRole("searchbox", { name: "Filter deals" });
    expect(box).toHaveValue("acme");
    expect(box).toHaveAttribute("placeholder", "Filter deals");
  });
});

describe("Tabs", () => {
  const options = [
    { value: "all", label: "All", count: 12 },
    { value: "open", label: "Open" },
  ];

  it("marks the selected tab and shows counts", () => {
    render(<Tabs label="Filter" value="open" onChange={() => {}} options={options} />);
    expect(screen.getByRole("tab", { name: "Open" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: /All/ })).toHaveAttribute("aria-selected", "false");
    expect(screen.getByText("12")).toBeInTheDocument();
  });

  it("reports the tab that was clicked", async () => {
    const onChange = vi.fn();
    render(<Tabs label="Filter" value="open" onChange={onChange} options={options} />);
    await userEvent.click(screen.getByRole("tab", { name: /All/ }));
    expect(onChange).toHaveBeenCalledWith("all");
  });
});
