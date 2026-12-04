import type { UseFormSetError } from "react-hook-form";
import { ApiError } from "../api/client";
import { applyApiError } from "./formErrors";

type Values = { name: string; email: string };
const fields = ["name", "email"];

function setup() {
  const setError = vi.fn() as unknown as UseFormSetError<Values>;
  return { setError, spy: setError as unknown as ReturnType<typeof vi.fn> };
}

describe("applyApiError", () => {
  it("returns the existing record for a 409", () => {
    const { setError } = setup();
    const err = new ApiError(409, "Acme already exists.", {}, { id: 4, name: "Acme" });
    expect(applyApiError(err, setError, fields)).toEqual({
      message: null,
      duplicate: { id: 4, name: "Acme", message: "Acme already exists." },
    });
  });

  it("puts a 422 message under its field", () => {
    const { setError, spy } = setup();
    const err = new ApiError(422, "Add a name", { name: "Add a name" });
    expect(applyApiError(err, setError, fields)).toEqual({ message: null, duplicate: null });
    expect(spy).toHaveBeenCalledWith("name", { type: "server", message: "Add a name" });
  });

  it("returns a 422 message for an unknown field as the general message", () => {
    const { setError, spy } = setup();
    const err = new ApiError(422, "Pick a contact or a deal", { link: "Pick a contact or a deal" });
    expect(applyApiError(err, setError, fields)).toEqual({
      message: "Pick a contact or a deal",
      duplicate: null,
    });
    expect(spy).not.toHaveBeenCalled();
  });

  it("returns the message of any other API error", () => {
    const { setError } = setup();
    const err = new ApiError(404, "That record was not found.");
    expect(applyApiError(err, setError, fields).message).toBe("That record was not found.");
  });

  it("returns a generic message for an error that is not an API error", () => {
    const { setError } = setup();
    expect(applyApiError(new TypeError("offline"), setError, fields).message).toBe(
      "Something went wrong. Try again.",
    );
  });

  it("treats a 409 with no existing record as a plain error", () => {
    const { setError } = setup();
    const result = applyApiError(new ApiError(409, "Conflict"), setError, fields);
    expect(result).toEqual({ message: "Conflict", duplicate: null });
  });
});
