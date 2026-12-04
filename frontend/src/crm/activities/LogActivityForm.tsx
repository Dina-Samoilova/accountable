import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, type Resolver, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "../../components/Button";
import { DateField } from "../../components/fields/DateField";
import { TextArea } from "../../components/fields/TextArea";
import { todayLocal } from "../../lib/dates";
import { type ServerProblem, applyApiError } from "../formErrors";
import { useSaveActivity } from "./api";
import { KindToggle } from "./KindToggle";
import { type ActivityFormValues, activitySchema } from "./schema";
import styles from "./activities.module.css";

interface Props {
  contactId?: number;
  dealId?: number;
}

const FIELDS = [
  "kind",
  "description",
  "date",
  "follow_up_date",
  "contact_id",
  "deal_id",
  "done",
] as const;

/** The "Log activity" form at the top of a record's timeline. */
export function LogActivityForm({ contactId, dealId }: Props) {
  const save = useSaveActivity();
  const [problem, setProblem] = useState<ServerProblem | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ActivityFormValues>({
    resolver: ((values, context, options) =>
      (zodResolver(activitySchema) as Resolver<ActivityFormValues>)(
        { ...values, contact_id: contactId ?? null, deal_id: dealId ?? null } as ActivityFormValues,
        context,
        options,
      )) as Resolver<ActivityFormValues>,
    defaultValues: { kind: "note", description: "", date: todayLocal(), follow_up_date: "" },
  });

  const submit = handleSubmit(async (values) => {
    setProblem(null);
    try {
      await save.mutateAsync({
        values: {
          kind: values.kind,
          description: values.description,
          date: values.date,
          follow_up_date: values.follow_up_date || null,
          contact_id: contactId ?? null,
          deal_id: dealId ?? null,
        },
      });
      toast.success("Activity logged");
      reset({ kind: values.kind, description: "", date: todayLocal(), follow_up_date: "" });
    } catch (err) {
      setProblem(applyApiError(err, setError, FIELDS));
    }
  });

  return (
    <form onSubmit={submit} className={styles.logForm} noValidate aria-label="Log activity">
      <Controller
        control={control}
        name="kind"
        render={({ field }) => <KindToggle value={field.value} onChange={field.onChange} />}
      />
      <TextArea
        label="Description"
        rows={2}
        placeholder="What happened, or what needs to happen?"
        error={errors.description?.message}
        {...register("description")}
      />
      <div className={styles.logRow}>
        <DateField label="Date" error={errors.date?.message} {...register("date")} />
        <DateField
          label="Follow-up date (optional)"
          error={errors.follow_up_date?.message}
          {...register("follow_up_date")}
        />
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          Log activity
        </Button>
      </div>
      {problem?.message && <p className={styles.problem}>{problem.message}</p>}
    </form>
  );
}
