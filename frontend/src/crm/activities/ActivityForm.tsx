import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { Controller, type Resolver, useForm } from "react-hook-form";
import { toast } from "sonner";
import type { TimelineEntry } from "../../api/types";
import { Button } from "../../components/Button";
import { Dialog } from "../../components/Dialog";
import { DateField } from "../../components/fields/DateField";
import { RecordPicker } from "../../components/fields/RecordPicker";
import { SelectField } from "../../components/fields/SelectField";
import { TextArea } from "../../components/fields/TextArea";
import { todayLocal } from "../../lib/dates";
import { useContacts } from "../contacts/api";
import { useDeals } from "../deals/api";
import { type ServerProblem, applyApiError } from "../formErrors";
import styles from "../forms.module.css";
import { useSaveActivity } from "./api";
import { KindToggle } from "./KindToggle";
import { type ActivityFormValues, activitySchema } from "./schema";

const FIELDS = ["kind", "description", "date", "follow_up_date", "contact_id", "deal_id", "done"] as const;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Edit this logged entry */
  activity?: TimelineEntry;
  /** Log on this record. Without it the form has a picker for a contact or a deal (the dashboard). */
  target?: { contactId?: number; dealId?: number };
}

export function ActivityForm({ open, onOpenChange, activity, target }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={activity ? "Edit activity" : "Log activity"}>
      <Body activity={activity} target={target} onClose={() => onOpenChange(false)} />
    </Dialog>
  );
}

interface FormValues extends ActivityFormValues {
  link_type: "contact" | "deal";
  contact_id: number | null;
  deal_id: number | null;
}

function Body({
  activity,
  target,
  onClose,
}: {
  activity?: TimelineEntry;
  target?: { contactId?: number; dealId?: number };
  onClose: () => void;
}) {
  const needsPicker = !activity && !target;
  const save = useSaveActivity();
  const { data: contacts } = useContacts();
  const { data: deals } = useDeals();
  const [problem, setProblem] = useState<ServerProblem | null>(null);

  const contactOptions = useMemo(
    () => (contacts ?? []).map((c) => ({ id: c.id, label: c.name, detail: c.organization_name })),
    [contacts],
  );
  const dealOptions = useMemo(
    () => (deals ?? []).map((d) => ({ id: d.id, label: d.name, detail: d.organization_name })),
    [deals],
  );

  const {
    register,
    control,
    handleSubmit,
    setError,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: ((values, context, options) =>
      (zodResolver(activitySchema) as Resolver<FormValues>)(
        {
          ...values,
          contact_id: values.link_type === "contact" ? values.contact_id : null,
          deal_id: values.link_type === "deal" ? values.deal_id : null,
        },
        context,
        options,
      )) as Resolver<FormValues>,
    defaultValues: {
      kind: activity?.kind ?? "note",
      description: activity?.description ?? "",
      date: activity?.date ?? todayLocal(),
      follow_up_date: activity?.follow_up_date ?? "",
      link_type: (target?.dealId ?? activity?.deal_id) ? "deal" : "contact",
      contact_id: target?.contactId ?? activity?.contact_id ?? null,
      deal_id: target?.dealId ?? activity?.deal_id ?? null,
    },
  });
  const linkType = watch("link_type");

  const submit = handleSubmit(async (values) => {
    setProblem(null);
    try {
      await save.mutateAsync({
        id: activity?.id,
        values: {
          kind: values.kind,
          description: values.description,
          date: values.date,
          follow_up_date: values.follow_up_date || null,
          ...(activity ? {} : {
            contact_id: values.link_type === "contact" ? values.contact_id : null,
            deal_id: values.link_type === "deal" ? values.deal_id : null,
          }),
        },
      });
      toast.success(activity ? "Activity saved" : "Activity logged");
      onClose();
    } catch (err) {
      setProblem(applyApiError(err, setError, FIELDS));
    }
  });

  return (
    <form onSubmit={submit} className={styles.form} noValidate>
      {problem?.message && <p className={styles.problem}>{problem.message}</p>}
      <Controller
        control={control}
        name="kind"
        render={({ field }) => <KindToggle value={field.value} onChange={field.onChange} />}
      />
      {needsPicker && (
        <div className={styles.grid}>
          <SelectField
            label="Log on a"
            options={[
              { value: "contact", label: "Contact" },
              { value: "deal", label: "Deal" },
            ]}
            {...register("link_type", {
              onChange: () => {
                setValue("contact_id", null);
                setValue("deal_id", null);
              },
            })}
          />
          {linkType === "contact" ? (
            <Controller
              control={control}
              name="contact_id"
              render={({ field }) => (
                <RecordPicker
                  label="Contact"
                  value={field.value}
                  onChange={field.onChange}
                  options={contactOptions}
                  placeholder="Pick a contact"
                  error={errors.contact_id?.message}
                />
              )}
            />
          ) : (
            <Controller
              control={control}
              name="deal_id"
              render={({ field }) => (
                <RecordPicker
                  label="Deal"
                  value={field.value}
                  onChange={field.onChange}
                  options={dealOptions}
                  placeholder="Pick a deal"
                  error={errors.contact_id?.message}
                />
              )}
            />
          )}
        </div>
      )}
      <TextArea label="Description" rows={3} error={errors.description?.message} {...register("description")} />
      <div className={styles.grid}>
        <DateField label="Date" error={errors.date?.message} {...register("date")} />
        <DateField label="Follow-up date (optional)" error={errors.follow_up_date?.message} {...register("follow_up_date")} />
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
