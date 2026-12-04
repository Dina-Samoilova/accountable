// Format checks shared by the forms. They mirror backend/crm/rules.py.

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const WEBSITE_RE = /^(https?:\/\/)?[^\s/@:]+\.[^\s/@:]+(:\d+)?(\/\S*)?$/i;

export function isEmail(value: string): boolean {
  return EMAIL_RE.test(value);
}

export function isWebsite(value: string): boolean {
  return WEBSITE_RE.test(value);
}

export function blank(value: unknown): boolean {
  return value === null || value === undefined || String(value).trim() === "";
}

export function isWholeNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

import { z } from "zod";

/** Wraps a checker (field -> message) as a Zod schema, so React Hook Form shows each message under its field. */
// `never` accepts any checker; the form decides the values' shape, the checker validates it.
export function schemaFromChecker(check: (values: never) => Record<string, string>) {
  return z.any().superRefine((values, ctx) => {
    for (const [field, message] of Object.entries(check((values ?? {}) as never))) {
      ctx.addIssue({ code: "custom", path: [field], message });
    }
  });
}
