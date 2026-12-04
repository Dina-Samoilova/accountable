import cases from "../../../shared/validation-cases.json";
import { activitySchema } from "./activities/schema";
import { contactSchema } from "./contacts/schema";
import { dealSchema, makeDealSchema } from "./deals/schema";
import { organizationSchema } from "./organizations/schema";

type Case = {
  type: string;
  name: string;
  input: Record<string, unknown>;
  errors: Record<string, string>;
};

const schemas: Record<string, typeof organizationSchema> = {
  organization: organizationSchema,
  contact: contactSchema,
  deal: dealSchema,
  activity: activitySchema,
};

/** First message per field, the way React Hook Form shows them. */
function firstErrors(schema: typeof organizationSchema, input: unknown): Record<string, string> {
  const result = schema.safeParse(input);
  const errors: Record<string, string> = {};
  if (!result.success) {
    for (const issue of result.error.issues) {
      const field = String(issue.path[0]);
      if (!(field in errors)) errors[field] = issue.message;
    }
  }
  return errors;
}

describe("shared validation cases (the same file the backend tests run)", () => {
  for (const c of cases.cases as unknown as Case[]) {
    it(`${c.type}: ${c.name}`, () => {
      expect(firstErrors(schemas[c.type], c.input)).toEqual(c.errors);
    });
  }
});

describe("deal form", () => {
  const open = { name: "A", organization_id: 1, stage: "new", value: 10, probability: 5 };

  it("needs a close date only while open", () => {
    expect(firstErrors(dealSchema, { ...open, close_date: "" })).toEqual({
      close_date: "Add an expected close date",
    });
    expect(firstErrors(dealSchema, { ...open, stage: "won", close_date: "" })).toEqual({});
    expect(firstErrors(dealSchema, { ...open, stage: "lost", close_date: "" })).toEqual({});
  });

  it("needs a date of today or later when reopening", () => {
    const reopen = makeDealSchema({ reopening: true, today: "2026-12-04" });
    expect(firstErrors(reopen, { ...open, close_date: "2026-12-03" })).toEqual({
      close_date: "Pick a date of today or later",
    });
    expect(firstErrors(reopen, { ...open, close_date: "2026-12-04" })).toEqual({});
    expect(firstErrors(reopen, { ...open, close_date: "" })).toEqual({
      close_date: "Add an expected close date",
    });
  });

  it("lets an open deal that is already late keep its date when it is not being reopened", () => {
    const plain = makeDealSchema({ reopening: false, today: "2026-12-04" });
    expect(firstErrors(plain, { ...open, close_date: "2026-01-01" })).toEqual({});
  });
});
