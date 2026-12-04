import { blank, isEmail, schemaFromChecker } from "../../lib/validate";

export interface ContactFormValues {
  name: string;
  email: string;
  phone: string;
  job_title: string;
  organization_id: number | null;
  status: string;
}

const STATUSES = ["lead", "qualified", "customer"];

export function checkContact(v: Partial<Record<keyof ContactFormValues, unknown>>) {
  const errors: Record<string, string> = {};
  if (blank(v.name)) errors.name = "Add a name";
  if (!STATUSES.includes(String(v.status))) errors.status = "Pick a status";
  if (!blank(v.email)) {
    if (!isEmail(String(v.email).trim()))
      errors.email = "Enter a valid email like name@example.com";
  } else if (blank(v.phone)) {
    errors.email = "Add an email or a phone number";
  }
  return errors;
}

export const contactSchema = schemaFromChecker(checkContact);
