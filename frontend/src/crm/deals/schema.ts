import type { Stage } from "../../api/types";
import { blank, isWholeNumber, schemaFromChecker } from "../../lib/validate";
import { STAGES, isOpen } from "./stages";

export interface DealFormValues {
  name: string;
  organization_id: number | null;
  contact_id: number | null;
  stage: Stage;
  value: number | null;
  probability: number | null;
  close_date: string;
}

export const MAX_VALUE = 100_000_000;

interface Options {
  /** The deal was Won or Lost and the form now puts it in an open stage. */
  reopening?: boolean;
  today?: string;
}

type Values = Partial<Record<keyof DealFormValues, unknown>>;

const isEmpty = (v: unknown) => v === null || v === undefined || v === "";

function valueError(value: unknown): string | null {
  if (isEmpty(value)) return "Add a value";
  if (!isWholeNumber(value)) return "Enter a whole number";
  if (value < 0 || value > MAX_VALUE) return "Value must be between $0 and $100,000,000";
  return null;
}

function probabilityError(probability: unknown): string | null {
  if (isEmpty(probability)) return null;
  if (!isWholeNumber(probability)) return "Enter a whole number";
  if (probability < 0 || probability > 100) return "Probability must be between 0 and 100";
  return null;
}

function closeDateError(v: Values, stage: Stage, options: Options): string | null {
  if (STAGES.includes(stage) && isOpen(stage) && blank(v.close_date)) {
    return "Add an expected close date";
  }
  const reopenedInThePast =
    options.reopening &&
    options.today &&
    !blank(v.close_date) &&
    String(v.close_date) < options.today;
  return reopenedInThePast ? "Pick a date of today or later" : null;
}

export function checkDeal(v: Values, options: Options = {}) {
  const stage = v.stage as Stage;
  const found: Record<string, string | null> = {
    name: blank(v.name) ? "Add a name" : null,
    organization_id: isEmpty(v.organization_id) ? "Pick an organization" : null,
    stage: STAGES.includes(stage) ? null : "Pick a stage",
    value: valueError(v.value),
    probability: probabilityError(v.probability),
    close_date: closeDateError(v, stage, options),
  };
  const errors: Record<string, string> = {};
  for (const [field, message] of Object.entries(found)) {
    if (message) errors[field] = message;
  }
  return errors;
}

export const dealSchema = schemaFromChecker((v) => checkDeal(v));

export function makeDealSchema(options: Options) {
  return schemaFromChecker((v) => checkDeal(v, options));
}
