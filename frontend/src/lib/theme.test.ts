import { THEME_KEY, applyTheme, currentTheme, readTheme, saveTheme } from "./theme";

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe("readTheme", () => {
  it("is light with nothing stored", () => {
    expect(readTheme()).toBe("light");
  });

  it("is dark when dark is stored", () => {
    localStorage.setItem(THEME_KEY, "dark");
    expect(readTheme()).toBe("dark");
  });

  it("is light for any other value", () => {
    localStorage.setItem(THEME_KEY, "purple");
    expect(readTheme()).toBe("light");
  });

  it("is light when reading storage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readTheme()).toBe("light");
  });
});

describe("saveTheme", () => {
  it("stores the value under accountable-theme", () => {
    saveTheme("dark");
    expect(localStorage.getItem("accountable-theme")).toBe("dark");
  });

  it("does not throw when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => saveTheme("dark")).not.toThrow();
  });
});

describe("applyTheme", () => {
  it("sets data-theme on the root element", () => {
    applyTheme("dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    applyTheme("light");
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  });
});

describe("currentTheme", () => {
  it("reads the mode from the page, and is light when none is set", () => {
    expect(currentTheme()).toBe("light");
    applyTheme("dark");
    expect(currentTheme()).toBe("dark");
  });
});
