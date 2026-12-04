import { useState } from "react";
import { Button } from "../../components/Button";
import { Dialog } from "../../components/Dialog";
import { DateField } from "../../components/fields/DateField";
import { addDays, todayLocal } from "../../lib/dates";
import { STAGE_LABEL } from "../deals/stages";
import type { Stage } from "../../api/types";

interface Props {
  dealName: string;
  stage: Stage;
  onConfirm: (closeDate: string) => void;
  onCancel: () => void;
}

/** Asks for a new expected close date before a Won or Lost deal goes back to an open column. */
export function ReopenDialog({ dealName, stage, onConfirm, onCancel }: Props) {
  const today = todayLocal();
  const [value, setValue] = useState(addDays(today, 30));
  const [error, setError] = useState<string | undefined>();

  function submit() {
    if (!value) return setError("Add an expected close date");
    if (value < today) return setError("Pick a date of today or later");
    onConfirm(value);
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onCancel()}
      title="Reopen deal"
      description={`${dealName} will move to ${STAGE_LABEL[stage]}. When do you expect it to close?`}
      width={440}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        style={{ display: "flex", flexDirection: "column", gap: 16 }}
        noValidate
      >
        <DateField
          label="Expected close date"
          value={value}
          min={today}
          onChange={(e) => {
            setValue(e.target.value);
            setError(undefined);
          }}
          error={error}
        />
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <Button onClick={onCancel}>Cancel</Button>
          <Button type="submit" variant="primary">
            Reopen deal
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
