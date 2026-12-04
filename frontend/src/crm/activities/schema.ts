import { blank, schemaFromChecker } from "../../lib/validate";

export interface ActivityFormValues {
  kind: string;
  description: string;
  date: string;
  follow_up_date: string;
}

const KINDS = ["note", "call", "email"];

/** A follow-up is overdue when it isn't done and its date is before today. */
export function isOverdue(
  entry: { follow_up_date: string | null; done: boolean },
  today: string,
): boolean {
  return !entry.done && entry.follow_up_date !== null && entry.follow_up_date < today;
}

export function checkActivity(v: Record<string, unknown>) {
  const errors: Record<string, string> = {};
  if (!KINDS.includes(String(v.kind))) errors.kind = "Pick a type";
  if (blank(v.description)) errors.description = "Add a description";
  if (blank(v.date)) errors.date = "Add a date";
  const hasContact = v.contact_id !== null && v.contact_id !== undefined;
  const hasDeal = v.deal_id !== null && v.deal_id !== undefined;
  if (!hasContact && !hasDeal) errors.contact_id = "Pick a contact or a deal";
  else if (hasContact && hasDeal) errors.contact_id = "Pick either a contact or a deal, not both";
  if (v.done && blank(v.follow_up_date)) errors.done = "Add a follow-up date first";
  return errors;
}

export const activitySchema = schemaFromChecker(checkActivity);
