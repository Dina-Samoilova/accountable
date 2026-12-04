import { blank, isWebsite, schemaFromChecker } from "../../lib/validate";

export interface OrganizationFormValues {
  name: string;
  website: string;
  industry: string;
  notes: string;
}

export function checkOrganization(v: Partial<Record<keyof OrganizationFormValues, unknown>>) {
  const errors: Record<string, string> = {};
  if (blank(v.name)) errors.name = "Add a name";
  if (!blank(v.website) && !isWebsite(String(v.website).trim())) {
    errors.website = "Enter a website like example.com";
  }
  return errors;
}

export const organizationSchema = schemaFromChecker(checkOrganization);
