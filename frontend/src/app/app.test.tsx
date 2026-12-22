import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { renderWithApp } from "../test-utils";
import { App } from "./App";
import { queryClient } from "./queryClient";

vi.mock("../crm/dashboard/DashboardPage", () => ({ DashboardPage: () => <p>Dashboard page</p> }));
vi.mock("../crm/organizations/OrganizationsList", () => ({
  OrganizationsList: () => <p>Organizations list</p>,
}));
vi.mock("../crm/organizations/OrganizationPage", () => ({
  OrganizationPage: () => <p>Organization page</p>,
}));
vi.mock("../crm/contacts/ContactsList", () => ({ ContactsList: () => <p>Contacts list</p> }));
vi.mock("../crm/contacts/ContactPage", () => ({ ContactPage: () => <p>Contact page</p> }));
vi.mock("../crm/deals/DealsList", () => ({ DealsList: () => <p>Deals list</p> }));
vi.mock("../crm/deals/DealPage", () => ({ DealPage: () => <p>Deal page</p> }));
vi.mock("../crm/pipeline/PipelinePage", () => ({ PipelinePage: () => <p>Pipeline page</p> }));

const routes: [string, string][] = [
  ["/", "Dashboard page"],
  ["/organizations", "Organizations list"],
  ["/organizations/3", "Organization page"],
  ["/contacts", "Contacts list"],
  ["/contacts/3", "Contact page"],
  ["/deals", "Deals list"],
  ["/deals/3", "Deal page"],
  ["/pipeline", "Pipeline page"],
];

describe("App", () => {
  it.each(routes)("shows the right page at %s", (route, text) => {
    renderWithApp(<App />, undefined, route);
    expect(screen.getByText(text)).toBeInTheDocument();
    const bar = within(screen.getByRole("banner"));
    expect(bar.getByPlaceholderText("Find an organization, contact or deal")).toBeInTheDocument();
    expect(bar.getByRole("button", { name: /^Account menu/ })).toBeInTheDocument();
  });

  it("explains an unknown address and links back to the dashboard", async () => {
    renderWithApp(<App />, undefined, "/nowhere");
    expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "Back to the dashboard" }));
    expect(screen.getByText("Dashboard page")).toBeInTheDocument();
  });

  it("navigates from the rail", async () => {
    renderWithApp(<App />);
    await userEvent.click(screen.getByRole("link", { name: "Deals" }));
    expect(screen.getByText("Deals list")).toBeInTheDocument();
  });

  it("marks only the current rail item", () => {
    renderWithApp(<App />, undefined, "/contacts");
    expect(screen.getByRole("link", { name: "Contacts" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
  });
});

describe("queryClient", () => {
  it("does not refetch on focus or retry failures", () => {
    const defaults = queryClient.getDefaultOptions().queries;
    expect(defaults?.refetchOnWindowFocus).toBe(false);
    expect(defaults?.retry).toBe(false);
  });
});
