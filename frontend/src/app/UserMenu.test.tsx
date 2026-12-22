import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as auth from "../api/auth";
import { chooseTheme } from "../lib/theme";
import { renderWithApp, stubApi, stubDevice } from "../test-utils";
import { UserMenu } from "./UserMenu";

const ME = { name: "Jane Smith", initials: "JS", email: "jane.smith@acme.com" };

beforeEach(() => {
  stubDevice(false);
  chooseTheme("light");
});
afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

// Test files share modules, so the next file must not get the last theme chosen here
afterAll(() => vi.resetModules());

async function open() {
  stubApi({ "GET /me": { body: ME } });
  renderWithApp(<UserMenu />);
  const u = userEvent.setup({ pointerEventsCheck: 0 });
  await u.click(await screen.findByRole("button", { name: "Account menu for Jane Smith" }));
  return u;
}

describe("UserMenu", () => {
  it("shows the initials on the button, and the name and email in the menu", async () => {
    await open();
    expect(screen.getByText("JS")).toBeInTheDocument();
    expect(screen.getByRole("menu")).toHaveTextContent("Jane Smithjane.smith@acme.com");
  });

  it("checks the current theme, and applies another one", async () => {
    const u = await open();
    expect(
      screen.getAllByRole("menuitemradio").map((item) => [item.textContent, item.ariaChecked]),
    ).toEqual([
      ["Light", "true"],
      ["Dark", "false"],
      ["System", "false"],
    ]);
    await u.click(screen.getByRole("menuitemradio", { name: "Dark" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("accountable-theme")).toBe("dark");
    await u.click(screen.getByRole("button", { name: /^Account menu/ }));
    expect(screen.getByRole("menuitemradio", { name: "Dark" })).toBeChecked();
  });

  it("signs out, from the keyboard too", async () => {
    const signOut = vi.spyOn(auth, "signOut").mockResolvedValue();
    const u = await open();
    await u.keyboard("{End}{Enter}");
    expect(signOut).toHaveBeenCalledOnce();
  });

  it("still signs out when the person's name doesn't load", async () => {
    const signOut = vi.spyOn(auth, "signOut").mockResolvedValue();
    stubApi({ "GET /me": { status: 500, body: {} } });
    renderWithApp(<UserMenu />);
    const u = userEvent.setup({ pointerEventsCheck: 0 });
    await u.click(screen.getByRole("button", { name: "Account menu" }));
    await u.click(screen.getByRole("menuitem", { name: "Sign out" }));
    expect(signOut).toHaveBeenCalledOnce();
  });
});
