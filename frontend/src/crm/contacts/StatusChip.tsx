import type { Status } from "../../api/types";
import { Chip } from "../../components/Chip";

const STATUS: Record<Status, { label: string; tint: string; dot: string }> = {
  lead: { label: "Lead", tint: "var(--info-tint)", dot: "var(--info)" },
  qualified: { label: "Qualified", tint: "var(--secondary-tint)", dot: "var(--secondary)" },
  customer: { label: "Customer", tint: "var(--primary-tint)", dot: "var(--primary)" },
};

export const STATUS_LABEL: Record<Status, string> = {
  lead: "Lead",
  qualified: "Qualified",
  customer: "Customer",
};

export function StatusChip({ status }: { status: Status }) {
  const s = STATUS[status];
  return (
    <Chip tint={s.tint} dot={s.dot}>
      {s.label}
    </Chip>
  );
}
