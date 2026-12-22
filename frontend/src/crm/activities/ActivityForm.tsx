import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { type Control, Controller, type Resolver, useForm, useWatch } from "react-hook-form";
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

const FIELDS = [
  "kind",
  "description",
  "date",
  "follow_up_date",
  "contact_id",
  "deal_id",
  "done",
] as const;

const LINK_OPTIONS = [
  { value: "contact", label: "Contact" },
  { value: "deal", label: "Deal" },
];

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
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={activity ? "Edit activity" : "Log activity"}
    >
      <Body activity={activity} target={target} onClose={() => onOpenChange(false)} />
    </Dialog>
  );
}

interface FormValues extends ActivityFormValues {
  link_type: "contact" | "deal";
  contact_id: number | null;
  deal_id: number | null;
}

type Target = { contactId?: number; dealId?: number };

/** Only the chosen kind of link is kept. */
function withChosenLink(values: FormValues) {
  return {
    contact_id: values.link_type === "contact" ? values.contact_id : null,
    deal_id: values.link_type === "deal" ? values.deal_id : null,
  };
}

const resolver: Resolver<FormValues> = (values, context, options) =>
  (zodResolver(activitySchema) as Resolver<FormValues>)(
    { ...values, ...withChosenLink(values) },
    context,
    options,
  );

function linkDefaults(activity?: TimelineEntry, target?: Target) {
  const dealId = target?.dealId ?? activity?.deal_id ?? null;
  return {
    link_type: dealId ? ("deal" as const) : ("contact" as const),
    contact_id: target?.contactId ?? activity?.contact_id ?? null,
    deal_id: dealId,
  };
}

function activityDefaults(activity?: TimelineEntry, target?: Target): FormValues {
  return {
    kind: activity?.kind ?? "note",
    description: activity?.description ?? "",
    date: activity?.date ?? todayLocal(),
    follow_up_date: activity?.follow_up_date ?? "",
    ...linkDefaults(activity, target),
  };
}

/** The link can only be chosen when logging a new entry. */
function saveValues(values: FormValues, isNew: boolean) {
  return {
    kind: values.kind,
    description: values.description,
    date: values.date,
    follow_up_date: values.follow_up_date || null,
    ...(isNew ? withChosenLink(values) : {}),
  };
}

interface PickerOption {
  id: number;
  label: string;
  detail: string | null;
}

function LinkPicker({
  linkType,
  control,
  contactOptions,
  dealOptions,
  error,
}: {
  linkType: FormValues["link_type"];
  control: Control<FormValues>;
  contactOptions: PickerOption[];
  dealOptions: PickerOption[];
  error?: string;
}) {
  const isContact = linkType === "contact";
  return (
    <Controller
      control={control}
      name={isContact ? "contact_id" : "deal_id"}
      render={({ field }) => (
        <RecordPicker
          label={isContact ? "Contact" : "Deal"}
          value={field.value}
          onChange={field.onChange}
          options={isContact ? contactOptions : dealOptions}
          placeholder={isContact ? "Pick a contact" : "Pick a deal"}
          error={error}
        />
      )}
    />
  );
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
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver,
    defaultValues: activityDefaults(activity, target),
  });
  const linkType = useWatch({ control, name: "link_type" });

  const submit = handleSubmit(async (values) => {
    setProblem(null);
    try {
      await save.mutateAsync({ id: activity?.id, values: saveValues(values, !activity) });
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
          <Controller
            control={control}
            name="link_type"
            render={({ field }) => (
              <SelectField
                label="Log on a"
                options={LINK_OPTIONS}
                value={field.value}
                onChange={(next) => {
                  field.onChange(next);
                  setValue("contact_id", null);
                  setValue("deal_id", null);
                }}
              />
            )}
          />
          <LinkPicker
            linkType={linkType}
            control={control}
            contactOptions={contactOptions}
            dealOptions={dealOptions}
            error={errors.contact_id?.message}
          />
        </div>
      )}
      <TextArea
        label="Description"
        rows={3}
        error={errors.description?.message}
        {...register("description")}
      />
      <div className={styles.grid}>
        <DateField label="Date" error={errors.date?.message} {...register("date")} />
        <DateField
          label="Follow-up date (optional)"
          error={errors.follow_up_date?.message}
          {...register("follow_up_date")}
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
