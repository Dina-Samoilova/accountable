import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError } from "../api/client";

export interface ServerProblem {
  /** A message that isn't tied to one field */
  message: string | null;
  /** The existing record behind a 409 */
  duplicate: { id: number; name: string; message: string } | null;
}

/** Puts a failed save's messages under their fields. The backend's answer is final (R2.5). */
export function applyApiError<T extends FieldValues>(
  err: unknown,
  setError: UseFormSetError<T>,
  fields: readonly string[],
): ServerProblem {
  if (err instanceof ApiError) {
    if (err.status === 409 && err.existing) {
      return { message: null, duplicate: { ...err.existing, message: err.message } };
    }
    if (err.status === 422) {
      let general: string | null = null;
      for (const [field, message] of Object.entries(err.errors)) {
        if (fields.includes(field)) setError(field as Path<T>, { type: "server", message });
        else general = message;
      }
      return { message: general, duplicate: null };
    }
    return { message: err.message, duplicate: null };
  }
  return { message: "Something went wrong. Try again.", duplicate: null };
}
