import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { keys } from "../../api/keys";
import { makeDashboard, renderWithApp, stubApi, stubLayout } from "../../test-utils";
import { DashboardPage } from "./DashboardPage";

const user = () => userEvent.setup({ pointerEventsCheck: 0 });

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderDashboard(seed = true) {
  return renderWithApp(<DashboardPage />, (qc) => {
    if (seed) qc.setQueryData(keys.dashboard, makeDashboard());
    qc.setQueryData(keys.organizations, []);
    qc.setQueryData(keys.contacts, []);
    qc.setQueryData(keys.deals, []);
  });
}

describe("DashboardPage", () => {
  it("shows every panel", () => {
    stubLayout();
    stubApi({});
    renderDashboard();
    expect(screen.getByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByTestId("headline")).toBeInTheDocument();
    expect(screen.getByTestId("pipeline-blocks")).toBeInTheDocument();
    expect(screen.getByTestId("revenue-chart")).toBeInTheDocument();
    expect(screen.getByTestId("won-chart")).toBeInTheDocument();
    expect(screen.getByTestId("funnel")).toBeInTheDocument();
    expect(screen.getByText("Follow-ups")).toBeInTheDocument();
    expect(screen.getByText("Recent activity")).toBeInTheDocument();
  });

  it("opens the add deal form", async () => {
    stubLayout();
    stubApi({});
    renderDashboard();
    await user().click(screen.getByRole("button", { name: "Add deal" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("opens the log activity form", async () => {
    stubLayout();
    stubApi({});
    renderDashboard();
    await user().click(screen.getByRole("button", { name: "Log activity" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("says when the dashboard did not load", async () => {
    stubApi({ "GET /dashboard": { status: 500 } });
    renderDashboard(false);
    expect(await screen.findByRole("alert")).toHaveTextContent("The dashboard did not load.");
  });

  it("shows loading while waiting", () => {
    stubApi({ "GET /dashboard": { body: makeDashboard() } });
    renderDashboard(false);
    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });
});
