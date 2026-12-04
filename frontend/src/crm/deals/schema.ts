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

export function checkDeal(v: Partial<Record<keyof DealFormValues, unknown>>, options: Options = {}) {
  const errors: Record<string, string> = {};
  if (blank(v.name)) errors.name = "Add a name";
  if (v.organization_id === null || v.organization_id === undefined) errors.organization_id = "Pick an organization";
  const stage = v.stage as Stage;
  if (!STAGES.includes(stage)) errors.stage = "Pick a stage";

  if (v.value === null || v.value === undefined || v.value === "") errors.value = "Add a value";
  else if (!isWholeNumber(v.value)) errors.value = "Enter a whole number";
  else if (v.value < 0 || v.value > MAX_VALUE) errors.value = "Value must be between $0 and $100,000,000";

  if (v.probability !== null && v.probability !== undefined && v.probability !== "") {
    if (!isWholeNumber(v.probability)) errors.probability = "Enter a whole number";
    else if (v.probability < 0 || v.probability > 100) errors.probability = "Probability must be between 0 and 100";
  }

  if (STAGES.includes(stage) && isOpen(stage) && blank(v.close_date)) {
    errors.close_date = "Add an expected close date";
  } else if (options.reopening && options.today && !blank(v.close_date) && String(v.close_date) < options.today) {
    errors.close_date = "Pick a date of today or later";
  }
  return errors;
}

export const dealSchema = schemaFromChecker((v) => checkDeal(v));

export function makeDealSchema(options: Options) {
  return schemaFromChecker((v) => checkDeal(v, options));
}
