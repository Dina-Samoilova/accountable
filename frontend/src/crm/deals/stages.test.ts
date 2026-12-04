import { DEFAULT_PROBABILITY, OPEN_STAGES, isLate, isOpen } from "./stages";

describe("default probabilities", () => {
  it("match the spec", () => {
    expect(DEFAULT_PROBABILITY).toEqual({
      new: 5,
      qualified: 20,
      proposal: 50,
      negotiation: 70,
      won: 100,
      lost: 0,
    });
  });
  it("has four open stages in order", () => {
    expect(OPEN_STAGES).toEqual(["new", "qualified", "proposal", "negotiation"]);
    expect(isOpen("won")).toBe(false);
    expect(isOpen("negotiation")).toBe(true);
  });
});

describe("isLate", () => {
  const today = "2026-12-04";
  it("is late the day after the close date", () => {
    expect(isLate({ stage: "proposal", close_date: "2026-12-03" }, today)).toBe(true);
  });
  it("is not late on the close date or before", () => {
    expect(isLate({ stage: "proposal", close_date: "2026-12-04" }, today)).toBe(false);
    expect(isLate({ stage: "proposal", close_date: "2026-12-05" }, today)).toBe(false);
  });
  it("is never late once won or lost, or with no date", () => {
    expect(isLate({ stage: "won", close_date: "2020-01-01" }, today)).toBe(false);
    expect(isLate({ stage: "lost", close_date: "2020-01-01" }, today)).toBe(false);
    expect(isLate({ stage: "new", close_date: null }, today)).toBe(false);
  });
});
