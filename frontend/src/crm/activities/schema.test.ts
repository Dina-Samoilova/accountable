import { activitySchema, isOverdue } from "./schema";

describe("isOverdue", () => {
  const today = "2026-12-04";
  it("is overdue the day after the follow-up date", () => {
    expect(isOverdue({ follow_up_date: "2026-12-03", done: false }, today)).toBe(true);
  });
  it("is not overdue on the follow-up date or before it", () => {
    expect(isOverdue({ follow_up_date: "2026-12-04", done: false }, today)).toBe(false);
    expect(isOverdue({ follow_up_date: "2026-12-05", done: false }, today)).toBe(false);
  });
  it("is not overdue when done or without a date", () => {
    expect(isOverdue({ follow_up_date: "2026-01-01", done: true }, today)).toBe(false);
    expect(isOverdue({ follow_up_date: null, done: false }, today)).toBe(false);
  });
});

describe("activity form", () => {
  const base = {
    kind: "call",
    description: "Hello",
    date: "2026-12-04",
    contact_id: 1,
    deal_id: null,
  };
  it("refuses done without a follow-up date", () => {
    const r = activitySchema.safeParse({ ...base, done: true, follow_up_date: "" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe("Add a follow-up date first");
  });
  it("accepts done with a follow-up date", () => {
    expect(
      activitySchema.safeParse({ ...base, done: true, follow_up_date: "2026-12-01" }).success,
    ).toBe(true);
  });
});
