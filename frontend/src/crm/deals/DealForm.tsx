import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { Controller, type Resolver, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import type { Deal, Stage } from "../../api/types";
import { Button } from "../../components/Button";
import { Dialog } from "../../components/Dialog";
import { DateField } from "../../components/fields/DateField";
import { MoneyField } from "../../components/fields/MoneyField";
import { PercentField } from "../../components/fields/PercentField";
import { RecordPicker } from "../../components/fields/RecordPicker";
import { SelectField } from "../../components/fields/SelectField";
import { TextField } from "../../components/fields/TextField";
import { addDays, todayLocal } from "../../lib/dates";
import { useContacts } from "../contacts/api";
import { type ServerProblem, applyApiError } from "../formErrors";
import styles from "../forms.module.css";
import { useOrganizations } from "../organizations/api";
import { useSaveDeal } from "./api";
import { type DealFormValues, makeDealSchema } from "./schema";
import { DEFAULT_PROBABILITY, STAGES, STAGE_LABEL, isOpen } from "./stages";

const FIELDS = [
  "name",
  "organization_id",
  "contact_id",
  "stage",
  "value",
  "probability",
  "close_date",
] as const;
const STAGE_OPTIONS = STAGES.map((s) => ({ value: s, label: STAGE_LABEL[s] }));

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deal?: Deal;
  /** Starting values for a new deal, such as the column it's added from */
  initial?: Partial<DealFormValues>;
  onSaved?: (deal: Deal) => void;
}

export function DealForm({ open, onOpenChange, deal, initial, onSaved }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={deal ? "Edit deal" : "Add deal"}>
      <Body deal={deal} initial={initial} onClose={() => onOpenChange(false)} onSaved={onSaved} />
    </Dialog>
  );
}

function dealDefaults(
  deal: Deal | undefined,
  initial: Partial<DealFormValues> | undefined,
  today: string,
): DealFormValues {
  if (deal) {
    return {
      name: deal.name,
      organization_id: deal.organization_id,
      contact_id: deal.contact_id,
      stage: deal.stage,
      value: deal.value,
      probability: deal.probability,
      close_date: deal.close_date ?? "",
    };
  }
  const stage = initial?.stage ?? "new";
  return {
    name: "",
    organization_id: null,
    contact_id: null,
    stage,
    value: null,
    probability: DEFAULT_PROBABILITY[stage],
    close_date: isOpen(stage) ? addDays(today, 30) : today,
    ...initial,
  };
}

function Body({
  deal,
  initial,
  onClose,
  onSaved,
}: {
  deal?: Deal;
  initial?: Partial<DealFormValues>;
  onClose: () => void;
  onSaved?: (deal: Deal) => void;
}) {
  const { data: organizations } = useOrganizations();
  const { data: contacts } = useContacts();
  const save = useSaveDeal();
  const [problem, setProblem] = useState<ServerProblem | null>(null);

  const originalStage: Stage | null = deal?.stage ?? null;
  const originalClosed = originalStage !== null && !isOpen(originalStage);
  const today = todayLocal();

  const [defaults] = useState(() => dealDefaults(deal, initial, today));

  const resolver: Resolver<DealFormValues> = (values, context, options) =>
    (
      zodResolver(
        makeDealSchema({ reopening: originalClosed && isOpen(values.stage), today }),
      ) as Resolver<DealFormValues>
    )(values, context, options);

  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<DealFormValues>({ resolver, defaultValues: defaults });

  const orgId = useWatch({ control, name: "organization_id" });
  const stage = useWatch({ control, name: "stage" });
  const closingNow = !isOpen(stage) && stage !== originalStage;
  const reopening = originalClosed && isOpen(stage);

  const orgOptions = useMemo(
    () => (organizations ?? []).map((o) => ({ id: o.id, label: o.name })),
    [organizations],
  );
  const orgName = orgOptions.find((o) => o.id === orgId)?.label;
  const contactOptions = useMemo(
    () =>
      (contacts ?? []).map((c) => ({
        id: c.id,
        label: c.name,
        detail: c.organization_name ? `at ${c.organization_name}` : null,
        first: orgId !== null && c.organization_id === orgId,
      })),
    [contacts, orgId],
  );

  function onStageChange(next: Stage) {
    if (next === originalStage && deal) {
      setValue("probability", deal.probability);
      setValue("close_date", deal.close_date ?? "");
      return;
    }
    setValue("probability", DEFAULT_PROBABILITY[next]);
    if (!isOpen(next)) setValue("close_date", today);
    else if (originalClosed) setValue("close_date", "");
  }

  const submit = handleSubmit(async (values) => {
    setProblem(null);
    try {
      const saved = await save.mutateAsync({ id: deal?.id, values });
      toast.success("Deal saved");
      onClose();
      onSaved?.(saved);
    } catch (err) {
      setProblem(applyApiError(err, setError, FIELDS));
    }
  });

  return (
    <form onSubmit={submit} className={styles.form} noValidate>
      {problem?.message && <p className={styles.problem}>{problem.message}</p>}
      <TextField label="Name" error={errors.name?.message} {...register("name")} />
      <div className={styles.grid}>
        <Controller
          control={control}
          name="organization_id"
          render={({ field }) => (
            <RecordPicker
              label="Organization"
              value={field.value}
              onChange={field.onChange}
              options={orgOptions}
              placeholder="Pick an organization"
              error={errors.organization_id?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="contact_id"
          render={({ field }) => (
            <RecordPicker
              label="Main contact"
              value={field.value}
              onChange={field.onChange}
              options={contactOptions}
              placeholder="No main contact"
              firstLabel={orgName ? `At ${orgName}` : "At this organization"}
              clearable
              error={errors.contact_id?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="stage"
          render={({ field }) => (
            <SelectField
              label="Stage"
              options={STAGE_OPTIONS}
              value={field.value}
              onChange={(next) => {
                field.onChange(next);
                onStageChange(next as Stage);
              }}
              error={errors.stage?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="value"
          render={({ field }) => (
            <MoneyField
              label="Value"
              value={field.value}
              onChange={field.onChange}
              error={errors.value?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="probability"
          render={({ field }) => (
            <PercentField
              label="Probability"
              value={field.value}
              onChange={field.onChange}
              error={errors.probability?.message}
            />
          )}
        />
        <DateField
          label={isOpen(stage) ? "Expected close" : "Close date"}
          disabled={closingNow}
          hint={
            closingNow
              ? "Set to today when you save."
              : reopening
                ? "Pick a new expected close date."
                : undefined
          }
          error={errors.close_date?.message}
          {...register("close_date")}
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
