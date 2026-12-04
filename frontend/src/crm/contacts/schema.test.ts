import { checkContact } from "./schema";

const valid = { name: "Jane", email: "jane@example.com", phone: "", status: "lead" };

describe("checkContact", () => {
  it("accepts a name, an email and a status", () => {
    expect(checkContact(valid)).toEqual({});
  });

  it("asks for a name", () => {
    expect(checkContact({ ...valid, name: "  " }).name).toBe("Add a name");
  });

  it("asks for a known status", () => {
    expect(checkContact({ ...valid, status: "vip" }).status).toBe("Pick a status");
  });

  it("rejects an email that is not an address", () => {
    expect(checkContact({ ...valid, email: "jane@" }).email).toBe(
      "Enter a valid email like name@example.com",
    );
  });

  it("needs an email or a phone number", () => {
    expect(checkContact({ ...valid, email: "" }).email).toBe("Add an email or a phone number");
  });

  it("accepts a phone number with no email", () => {
    expect(checkContact({ ...valid, email: "", phone: "555-0100" })).toEqual({});
  });
});
