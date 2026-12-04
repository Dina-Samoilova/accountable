import { addDays, daysBetween, isBefore, todayLocal } from "./dates";

afterEach(() => vi.useRealTimers());

describe("todayLocal", () => {
  it("uses the local date, not the UTC date", () => {
    vi.useFakeTimers();
    // 23:30 local on Dec 4. In UTC this is already Dec 5 for any zone behind UTC, so build it from local parts.
    vi.setSystemTime(new Date(2026, 11, 4, 23, 30));
    expect(todayLocal()).toBe("2026-12-04");
    expect(new Date(2026, 11, 4, 23, 30).toISOString().slice(0, 10)).not.toBe("2026-12-03");
  });
  it("uses the local date just after midnight", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 1, 0, 5));
    expect(todayLocal()).toBe("2026-01-01");
  });
});

describe("daysBetween", () => {
  it("counts across months and years", () => {
    expect(daysBetween("2026-01-30", "2026-02-02")).toBe(3);
    expect(daysBetween("2026-12-30", "2027-01-02")).toBe(3);
    expect(daysBetween("2026-12-04", "2026-12-04")).toBe(0);
    expect(daysBetween("2026-12-04", "2026-12-01")).toBe(-3);
  });
  it("is not thrown off by clock changes", () => {
    expect(daysBetween("2026-03-07", "2026-03-09")).toBe(2);
    expect(daysBetween("2026-10-30", "2026-11-02")).toBe(3);
  });
});

describe("isBefore and addDays", () => {
  it("compares dates", () => {
    expect(isBefore("2026-12-03", "2026-12-04")).toBe(true);
    expect(isBefore("2026-12-04", "2026-12-04")).toBe(false);
  });
  it("adds days across a month end", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2026-12-04", -4)).toBe("2026-11-30");
  });
});
