import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { Controller, type Resolver, useForm } from "react-hook-form";
import { toast } from "sonner";
import type { Organization } from "../../api/types";
import { Button } from "../../components/Button";
import { Dialog } from "../../components/Dialog";
import { SuggestField } from "../../components/fields/SuggestField";
import { TextArea } from "../../components/fields/TextArea";
import { TextField } from "../../components/fields/TextField";
import { DuplicateNotice } from "../DuplicateNotice";
import { type ServerProblem, applyApiError } from "../formErrors";
import styles from "../forms.module.css";
import { useOrganizations, useSaveOrganization } from "./api";
import { type OrganizationFormValues, organizationSchema } from "./schema";

const FIELDS = ["name", "website", "industry", "notes"] as const;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organization?: Organization;
  onSaved?: (organization: Organization) => void;
}

export function OrganizationForm({ open, onOpenChange, organization, onSaved }: Props) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={organization ? "Edit organization" : "Add organization"}
    >
      <Body organization={organization} onClose={() => onOpenChange(false)} onSaved={onSaved} />
    </Dialog>
  );
}

function organizationDefaults(organization?: Organization): OrganizationFormValues {
  return {
    name: organization?.name ?? "",
    website: organization?.website ?? "",
    industry: organization?.industry ?? "",
    notes: organization?.notes ?? "",
  };
}

function Body({
  organization,
  onClose,
  onSaved,
}: {
  organization?: Organization;
  onClose: () => void;
  onSaved?: (organization: Organization) => void;
}) {
  const { data: organizations } = useOrganizations();
  const save = useSaveOrganization();
  const [problem, setProblem] = useState<ServerProblem | null>(null);

  // Industries already in use, each once, ignoring capitals (R1.1).
  const industries = useMemo(
    () => industrySuggestions(organizations?.map((o) => o.industry) ?? []),
    [organizations],
  );

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<OrganizationFormValues>({
    resolver: zodResolver(organizationSchema) as Resolver<OrganizationFormValues>,
    defaultValues: organizationDefaults(organization),
  });

  const submit = handleSubmit(async (values) => {
    setProblem(null);
    try {
      const saved = await save.mutateAsync({ id: organization?.id, values });
      toast.success("Organization saved");
      onClose();
      onSaved?.(saved);
    } catch (err) {
      setProblem(applyApiError(err, setError, FIELDS));
    }
  });

  return (
    <form onSubmit={submit} className={styles.form} noValidate>
      {problem?.duplicate && <DuplicateNotice to="/organizations" existing={problem.duplicate} />}
      {problem?.message && <p className={styles.problem}>{problem.message}</p>}
      <TextField label="Name" error={errors.name?.message} {...register("name")} />
      <div className={styles.grid}>
        <TextField
          label="Website"
          placeholder="example.com"
          error={errors.website?.message}
          {...register("website")}
        />
        <Controller
          control={control}
          name="industry"
          render={({ field }) => (
            <SuggestField
              label="Industry"
              value={field.value ?? ""}
              onChange={field.onChange}
              onBlur={field.onBlur}
              inputRef={field.ref}
              options={industries}
              error={errors.industry?.message}
            />
          )}
        />
      </div>
      <TextArea label="Notes" error={errors.notes?.message} {...register("notes")} />
      <div className={styles.footer}>
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          Save
        </Button>
      </div>
    </form>
  );
}

/** Each industry once, keeping the first spelling, sorted. */
export function industrySuggestions(all: (string | null | undefined)[]): string[] {
  const seen = new Map<string, string>();
  for (const industry of all) {
    const text = industry?.trim();
    if (text && !seen.has(text.toLowerCase())) seen.set(text.toLowerCase(), text);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}
