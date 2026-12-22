import { act, renderHook } from "@testing-library/react";
import { stubDevice } from "../test-utils";
import { THEME_KEY, chooseTheme, readChoice, startTheme, useThemeChoice } from "./theme";

const onPage = () => document.documentElement.dataset.theme;
let stop = () => {};

function start(saved: string | null, isDeviceDark = false) {
  if (saved !== null) localStorage.setItem(THEME_KEY, saved);
  const device = stubDevice(isDeviceDark);
  stop = startTheme();
  return device;
}

function block(method: "getItem" | "setItem") {
  vi.spyOn(Storage.prototype, method).mockImplementation(() => {
    throw new Error("blocked");
  });
}

afterEach(() => {
  stop();
  stop = () => {};
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

// Test files share modules, so the next file must not get the last theme chosen here
afterAll(() => vi.resetModules());

describe("the saved choice", () => {
  it.each([
    [null, "light"],
    ["light", "light"],
    ["dark", "dark"],
    ["system", "system"],
    ["purple", "light"],
  ])("%s means %s", (saved, choice) => {
    if (saved !== null) localStorage.setItem("accountable-theme", saved);
    expect(readChoice()).toBe(choice);
  });

  it("is light when storage can't be read", () => {
    block("getItem");
    expect(readChoice()).toBe("light");
  });
});

describe("startTheme", () => {
  it.each([
    [null, true, "light"],
    ["light", true, "light"],
    ["dark", false, "dark"],
    ["system", true, "dark"],
    ["system", false, "light"],
  ])("with %s saved and a dark device: %s, the page is %s", (saved, isDeviceDark, mode) => {
    start(saved, isDeviceDark);
    expect(onPage()).toBe(mode);
  });

  it("follows the device while the choice is System", () => {
    const device = start("system");
    device.change(true);
    expect(onPage()).toBe("dark");
    device.change(false);
    expect(onPage()).toBe("light");
  });

  it("leaves Light and Dark alone when the device changes", () => {
    const device = start("light");
    device.change(true);
    expect(onPage()).toBe("light");
  });

  it("follows a choice made in another tab, and ignores other keys", () => {
    start("light");
    localStorage.setItem(THEME_KEY, "dark");
    window.dispatchEvent(new StorageEvent("storage", { key: "something-else" }));
    expect(onPage()).toBe("light");
    window.dispatchEvent(new StorageEvent("storage", { key: THEME_KEY }));
    expect(onPage()).toBe("dark");
  });

  it("stops following when it is told to", () => {
    const device = start("system");
    stop();
    device.change(true);
    expect(onPage()).toBe("light");
  });
});

describe("chooseTheme", () => {
  it("saves the choice, applies it and tells the menu", () => {
    start(null, true);
    const { result } = renderHook(useThemeChoice);
    expect(result.current).toBe("light");
    act(() => chooseTheme("system"));
    expect(result.current).toBe("system");
    expect(localStorage.getItem("accountable-theme")).toBe("system");
    expect(onPage()).toBe("dark");
  });

  it("still applies the choice when storage is blocked", () => {
    const device = start(null);
    block("setItem");
    chooseTheme("system");
    device.change(true);
    expect(onPage()).toBe("dark");
  });
});
