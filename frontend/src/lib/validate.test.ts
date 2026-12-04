import { blank, isEmail, isWholeNumber, isWebsite, schemaFromChecker } from "./validate";

describe("isEmail", () => {
  it("accepts an address and rejects text without a domain", () => {
    expect(isEmail("ada@example.com")).toBe(true);
    expect(isEmail("ada@example")).toBe(false);
    expect(isEmail("ada example@x.com")).toBe(false);
  });
});

describe("isWebsite", () => {
  it("accepts a domain with or without a scheme, port or path", () => {
    expect(isWebsite("example.com")).toBe(true);
    expect(isWebsite("https://example.com:8080/a/b")).toBe(true);
  });

  it("rejects text that is not an address", () => {
    expect(isWebsite("not a site")).toBe(false);
    expect(isWebsite("localhost")).toBe(false);
  });
});

describe("blank", () => {
  it("is true for null, undefined and whitespace", () => {
    expect(blank(null)).toBe(true);
    expect(blank(undefined)).toBe(true);
    expect(blank("   ")).toBe(true);
  });

  it("is false for any real value, including zero", () => {
    expect(blank("a")).toBe(false);
    expect(blank(0)).toBe(false);
  });
});

describe("isWholeNumber", () => {
  it("is true only for integers", () => {
    expect(isWholeNumber(3)).toBe(true);
    expect(isWholeNumber(3.5)).toBe(false);
    expect(isWholeNumber("3")).toBe(false);
  });
});

describe("schemaFromChecker", () => {
  const schema = schemaFromChecker((values: { name?: string }) =>
    blank(values.name) ? { name: "Name is required" } : ({} as Record<string, string>),
  );

  it("passes values the checker accepts", () => {
    expect(schema.safeParse({ name: "Ada" }).success).toBe(true);
  });

  it("turns each message into an issue on its field", () => {
    const result = schema.safeParse({ name: "" });
    expect(result.success).toBe(false);
    expect(result.error?.issues).toEqual([
      expect.objectContaining({ path: ["name"], message: "Name is required" }),
    ]);
  });

  it("copes with an empty value", () => {
    expect(schema.safeParse(null).success).toBe(false);
  });
});
