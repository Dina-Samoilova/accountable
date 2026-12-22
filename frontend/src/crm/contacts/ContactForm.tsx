import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { Controller, type Resolver, useForm } from "react-hook-form";
import { toast } from "sonner";
import type { Contact } from "../../api/types";
import { Button } from "../../components/Button";
import { Dialog } from "../../components/Dialog";
import { RecordPicker } from "../../components/fields/RecordPicker";
import { SelectField } from "../../components/fields/SelectField";
import { TextField } from "../../components/fields/TextField";
import { DuplicateNotice } from "../DuplicateNotice";
import { type ServerProblem, applyApiError } from "../formErrors";
import styles from "../forms.module.css";
import { useOrganizations } from "../organizations/api";
import { useSaveContact } from "./api";
import { type ContactFormValues, contactSchema } from "./schema";

const FIELDS = ["name", "email", "phone", "job_title", "organization_id", "status"] as const;

const STATUS_OPTIONS = [
  { value: "lead", label: "Lead" },
  { value: "qualified", label: "Qualified" },
  { value: "customer", label: "Customer" },
];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contact?: Contact;
  /** Starting values for a new contact, such as the organization it's added from */
  initial?: Partial<ContactFormValues>;
  onSaved?: (contact: Contact) => void;
}

export function ContactForm({ open, onOpenChange, contact, initial, onSaved }: Props) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={contact ? "Edit contact" : "Add contact"}
    >
      <Body
        contact={contact}
        initial={initial}
        onClose={() => onOpenChange(false)}
        onSaved={onSaved}
      />
    </Dialog>
  );
}

const NEW_CONTACT: ContactFormValues = {
  name: "",
  email: "",
  phone: "",
  job_title: "",
  organization_id: null,
  status: "lead",
};

function contactDefaults(
  contact?: Contact,
  initial?: Partial<ContactFormValues>,
): ContactFormValues {
  if (!contact) return { ...NEW_CONTACT, ...initial };
  return {
    name: contact.name,
    email: contact.email ?? "",
    phone: contact.phone ?? "",
    job_title: contact.job_title ?? "",
    organization_id: contact.organization_id,
    status: contact.status,
  };
}

function Body({
  contact,
  initial,
  onClose,
  onSaved,
}: {
  contact?: Contact;
  initial?: Partial<ContactFormValues>;
  onClose: () => void;
  onSaved?: (contact: Contact) => void;
}) {
  const { data: organizations } = useOrganizations();
  const save = useSaveContact();
  const [problem, setProblem] = useState<ServerProblem | null>(null);
  const options = useMemo(
    () => (organizations ?? []).map((o) => ({ id: o.id, label: o.name })),
    [organizations],
  );

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema) as Resolver<ContactFormValues>,
    defaultValues: contactDefaults(contact, initial),
  });

  const submit = handleSubmit(async (values) => {
    setProblem(null);
    try {
      const saved = await save.mutateAsync({ id: contact?.id, values });
      toast.success("Contact saved");
      onClose();
      onSaved?.(saved);
    } catch (err) {
      setProblem(applyApiError(err, setError, FIELDS));
    }
  });

  return (
    <form onSubmit={submit} className={styles.form} noValidate>
      {problem?.duplicate && <DuplicateNotice to="/contacts" existing={problem.duplicate} />}
      {problem?.message && <p className={styles.problem}>{problem.message}</p>}
      <div className={styles.grid}>
        <TextField label="Name" error={errors.name?.message} {...register("name")} />
        <TextField label="Job title" error={errors.job_title?.message} {...register("job_title")} />
        <TextField
          label="Email"
          type="email"
          error={errors.email?.message}
          {...register("email")}
        />
        <TextField label="Phone" error={errors.phone?.message} {...register("phone")} />
        <Controller
          control={control}
          name="organization_id"
          render={({ field }) => (
            <RecordPicker
              label="Organization"
              value={field.value}
              onChange={field.onChange}
              options={options}
              placeholder="No organization"
              clearable
              error={errors.organization_id?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="status"
          render={({ field }) => (
            <SelectField
              label="Status"
              options={STATUS_OPTIONS}
              value={field.value}
              onChange={field.onChange}
              error={errors.status?.message}
            />
          )}
        />
      </div>
      <div className={styles.footer}>
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          Save
        </Button>
      </div>
    </form>
  );
}
