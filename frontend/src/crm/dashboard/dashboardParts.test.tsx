import { TooltipProvider } from "@radix-ui/react-tooltip";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { addDays, todayLocal } from "../../lib/dates";
import { makeDashboard, makeEntry, renderWithApp, stubApi, stubLayout } from "../../test-utils";
import { RevenueChart, WonChart } from "./charts";
import { FollowUps } from "./FollowUps";
import { Funnel } from "./Funnel";
import { HeadlinePanel } from "./HeadlinePanel";
import { MoneyFigure } from "./MoneyFigure";
import { PipelineBlocks } from "./PipelineBlocks";
import { RecentActivity } from "./RecentActivity";

const user = () => userEvent.setup({ pointerEventsCheck: 0 });
const inTooltips = (ui: React.ReactElement) => render(<TooltipProvider>{ui}</TooltipProvider>);

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("MoneyFigure", () => {
  it("shows a small total in full, without a tooltip", () => {
    inTooltips(<MoneyFigure value={12500} testId="fig" />);
    expect(screen.getByTestId("fig")).toHaveTextContent("$12,500");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shortens a total of a million or more and gives the full figure on hover", async () => {
    inTooltips(<MoneyFigure value={2_345_678} testId="fig" />);
    const figure = screen.getByTestId("fig");
    expect(figure).not.toHaveTextContent("2,345,678");
    await user().hover(figure);
    expect((await screen.findAllByText("$2,345,678")).length).toBeGreaterThan(0);
  });
});

describe("HeadlinePanel", () => {
  it("shows the expected revenue, counts and win rate", () => {
    inTooltips(<HeadlinePanel headline={makeDashboard().headline} />);
    expect(screen.getByTestId("headline-expected")).toHaveTextContent("$12,000");
    expect(screen.getByTestId("headline-open-value")).toHaveTextContent("$40,000");
    expect(screen.getByTestId("headline-open-count")).toHaveTextContent("3");
    expect(screen.getByTestId("headline-won")).toHaveTextContent("$5,000");
    expect(screen.getByTestId("headline-win-rate")).toHaveTextContent("50%");
    expect(screen.getByTestId("headline-late")).toHaveAccessibleName("1 deal");
    expect(screen.getByText(/open deals/)).toBeInTheDocument();
  });

  it("says so when no deal has closed, and uses the singular for one open deal", () => {
    const headline = { ...makeDashboard().headline, win_rate: null, open_count: 1, late_count: 2 };
    inTooltips(<HeadlinePanel headline={headline} />);
    expect(screen.getByText("No closed deals")).toBeInTheDocument();
    expect(screen.getByText(/open deal$/)).toBeInTheDocument();
    expect(screen.getByTestId("headline-late")).toHaveAccessibleName("2 deals");
  });
});

describe("PipelineBlocks", () => {
  it("draws a block for each stage with its count and expected revenue", () => {
    inTooltips(<PipelineBlocks blocks={makeDashboard().pipeline} />);
    const qualified = screen.getByTestId("pipeline-block-qualified");
    expect(within(qualified).getByText("Qualified")).toBeInTheDocument();
    expect(qualified).toHaveTextContent("2 deals");
    expect(qualified).toHaveTextContent("$6,000 exp.");
    expect(screen.getByTestId("pipeline-block-new")).toHaveTextContent("1 deal ");
  });

  it("copes with an empty pipeline", () => {
    inTooltips(<PipelineBlocks blocks={[{ stage: "new", count: 0, value: 0, expected: 0 }]} />);
    expect(screen.getByTestId("pipeline-block-new")).toHaveTextContent("0 deals");
  });
});

describe("Funnel", () => {
  it("shows each stage with the share kept from the one before", () => {
    inTooltips(<Funnel steps={makeDashboard().funnel} />);
    expect(screen.getByTestId("funnel-new")).toHaveTextContent("Deals created");
    expect(screen.getByTestId("funnel-qualified")).toHaveTextContent("50% from New");
  });

  it("explains a bar on hover", async () => {
    inTooltips(<Funnel steps={makeDashboard().funnel} />);
    await user().hover(within(screen.getByTestId("funnel-qualified")).getByRole("button"));
    expect(
      (await screen.findAllByText(/Qualified: 5 deals, \$50,000 \(50% of the stage before\)/))
        .length,
    ).toBeGreaterThan(0);
  });

  it("copes with no deals at all", () => {
    inTooltips(<Funnel steps={[{ stage: "new", count: 0, value: 0, share: null }]} />);
    expect(screen.getByTestId("funnel-new")).toBeInTheDocument();
  });
});

describe("charts", () => {
  it("draws the revenue chart", () => {
    stubLayout();
    render(<RevenueChart months={makeDashboard().months} />);
    expect(screen.getByTestId("revenue-chart")).toBeInTheDocument();
  });

  it("draws the revenue chart when nothing was won", () => {
    stubLayout();
    render(<RevenueChart months={[{ month: "2026-01", revenue: 0, count: 0 }]} />);
    expect(screen.getByTestId("revenue-chart")).toBeInTheDocument();
  });

  it("draws the won chart", () => {
    stubLayout();
    render(<WonChart months={makeDashboard().months} />);
    expect(screen.getByTestId("won-chart")).toBeInTheDocument();
  });
});

describe("RecentActivity", () => {
  it("says when there is nothing yet", () => {
    renderWithApp(<RecentActivity items={[]} />);
    expect(screen.getByText("No activity yet.")).toBeInTheDocument();
  });

  it("lists entries with links to the contact or deal they belong to", () => {
    renderWithApp(
      <RecentActivity
        items={[
          makeEntry({
            id: 1,
            description: "Called Bob",
            label: "Bob",
            label_type: "contact",
            label_id: 5,
          }),
          makeEntry({
            id: 2,
            description: "Sent quote",
            kind: "email",
            label: "Big deal",
            label_type: "deal",
            label_id: 8,
          }),
          makeEntry({
            id: 3,
            description: "Moved to Proposal",
            kind: "stage_change",
            is_automatic: true,
          }),
          makeEntry({
            id: 4,
            description: "Now a customer",
            kind: "status_change",
            is_automatic: true,
          }),
          makeEntry({
            id: 5,
            description: "Link removed",
            kind: "deleted_link",
            is_automatic: true,
          }),
        ]}
      />,
    );
    expect(screen.getAllByTestId("recent")).toHaveLength(5);
    expect(screen.getByRole("link", { name: "Bob" })).toHaveAttribute("href", "/contacts/5");
    expect(screen.getByRole("link", { name: "Big deal" })).toHaveAttribute("href", "/deals/8");
    expect(screen.getByText("Moved to Proposal")).toBeInTheDocument();
  });
});

describe("RecentActivity, who did it", () => {
  it("shows who added each entry, sample data included", () => {
    const sample = { name: "Sample data", email: null };
    renderWithApp(
      <RecentActivity items={[makeEntry({ id: 1 }), makeEntry({ id: 2, created_by: sample })]} />,
    );
    const [first, second] = screen.getAllByTestId("recent");
    expect(within(first).getByText("Jane Smith")).toHaveAttribute("title", "jane.smith@acme.com");
    expect(within(second).getByText("Sample data")).toBeInTheDocument();
  });
});

describe("FollowUps", () => {
  const today = todayLocal();
  const due = (id: number, offset: number, extra = {}) =>
    makeEntry({
      id: id,
      description: `Follow up ${id}`,
      follow_up_date: addDays(today, offset),
      ...extra,
    });

  it("says when nothing is due", () => {
    stubApi({});
    renderWithApp(<FollowUps items={[]} />);
    expect(screen.getByText("Nothing is due in the next 14 days.")).toBeInTheDocument();
  });

  it("shows overdue and upcoming follow-ups with when they are due", () => {
    stubApi({});
    renderWithApp(
      <FollowUps
        items={[
          due(1, -2, { label: "Bob", label_type: "contact", label_id: 5 }),
          due(2, 0),
          due(3, 4, { label: "Big deal", label_type: "deal", label_id: 8 }),
        ]}
      />,
    );
    expect(screen.getByText("Overdue by 2 days")).toBeInTheDocument();
    expect(screen.getByText("Due today")).toBeInTheDocument();
    expect(screen.getByText("Due in 4 days")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Bob" })).toHaveAttribute("href", "/contacts/5");
    expect(screen.getByRole("link", { name: "Big deal" })).toHaveAttribute("href", "/deals/8");
  });

  it("takes a ticked follow-up off the list and tells the server", async () => {
    const calls = stubApi({ "PATCH /activities/1/done": { body: {} } });
    renderWithApp(<FollowUps items={[due(1, 1), due(2, 2)]} />);
    await user().click(screen.getByRole("checkbox", { name: "Mark done: Follow up 1" }));
    expect(screen.queryByText("Follow up 1")).not.toBeInTheDocument();
    expect(screen.getByText("Follow up 2")).toBeInTheDocument();
    expect(calls.map((call) => call.key)).toContain("PATCH /activities/1/done");
  });

  it("brings the follow-up back when the server refuses", async () => {
    stubApi({ "PATCH /activities/1/done": { status: 404, body: { message: "Gone" } } });
    renderWithApp(<FollowUps items={[due(1, 1)]} />);
    await user().click(screen.getByRole("checkbox", { name: "Mark done: Follow up 1" }));
    expect(await screen.findByText("Follow up 1")).toBeInTheDocument();
  });

  it("shows ten and offers the rest", async () => {
    stubApi({});
    const items = Array.from({ length: 12 }, (_, i) => due(i + 1, 1));
    renderWithApp(<FollowUps items={items} />);
    expect(screen.getAllByTestId("follow-up")).toHaveLength(10);
    const u = user();
    await u.click(screen.getByRole("button", { name: "Show all (12)" }));
    expect(screen.getAllByTestId("follow-up")).toHaveLength(12);
    await u.click(screen.getByRole("button", { name: "Show fewer" }));
    expect(screen.getAllByTestId("follow-up")).toHaveLength(10);
  });
});
