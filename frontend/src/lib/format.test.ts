import { dateOfMoment } from "./format";
import { date, dateShort, followUpLabel, money, moneyShort, month, percent } from "./format";

describe("money", () => {
  it("formats whole dollars with a sign and separators", () => {
    expect(money(12500)).toBe("$12,500");
    expect(money(0)).toBe("$0");
    expect(money(1234567)).toBe("$1,234,567");
  });
  it("moneyShort uses millions from $1,000,000", () => {
    expect(moneyShort(1200000)).toBe("$1.2M");
    expect(moneyShort(2200000)).toBe("$2.2M");
    expect(moneyShort(1000000)).toBe("$1M");
  });
  it("moneyShort leaves amounts under $1,000,000 in full", () => {
    expect(moneyShort(999999)).toBe("$999,999");
    expect(moneyShort(178000)).toBe("$178,000");
    expect(moneyShort(0)).toBe("$0");
  });
});

describe("percent", () => {
  it("adds a percent sign", () => {
    expect(percent(50)).toBe("50%");
    expect(percent(0)).toBe("0%");
    expect(percent(66.7)).toBe("67%");
  });
});

describe("dates", () => {
  it("formats a date the US way", () => {
    expect(date("2026-12-04")).toBe("Dec 4, 2026");
    expect(date("2026-01-31")).toBe("Jan 31, 2026");
    expect(date(null)).toBe("");
    expect(dateShort("2026-12-04")).toBe("Dec 4");
  });
  it("formats month labels, in full or short", () => {
    expect(month("2026-12")).toBe("Dec 2026");
    expect(month("2026-12", true)).toBe("Dec");
    expect(month("2026-02-14")).toBe("Feb 2026");
  });
});

describe("followUpLabel", () => {
  const today = "2026-12-04";
  it("says how late a follow-up is", () => {
    expect(followUpLabel("2026-12-03", today)).toBe("Overdue by 1 day");
    expect(followUpLabel("2026-12-01", today)).toBe("Overdue by 3 days");
  });
  it("says today", () => {
    expect(followUpLabel("2026-12-04", today)).toBe("Due today");
  });
  it("says how far away a follow-up is", () => {
    expect(followUpLabel("2026-12-09", today)).toBe("Due in 5 days");
    expect(followUpLabel("2026-12-05", today)).toBe("Due in 1 day");
  });
  it("counts across a month end", () => {
    expect(followUpLabel("2027-01-02", today)).toBe("Due in 29 days");
  });
});

describe("dateOfMoment", () => {
  const zone = process.env.TZ;
  afterEach(() => {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  });

  it.each([
    ["America/New_York", "2026-12-05T03:30:00Z", "Dec 4, 2026"],
    ["America/New_York", "2026-12-05T05:30:00Z", "Dec 5, 2026"],
    ["Asia/Tokyo", "2026-12-04T14:59:00Z", "Dec 4, 2026"],
    ["Asia/Tokyo", "2026-12-04T15:01:00Z", "Dec 5, 2026"],
    ["UTC", "2026-12-04T23:59:59Z", "Dec 4, 2026"],
  ])("in %s, %s is %s", (timeZone, moment, shown) => {
    process.env.TZ = timeZone;
    expect(dateOfMoment(moment)).toBe(shown);
  });
});
