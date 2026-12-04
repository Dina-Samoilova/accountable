import { Chip } from "../../components/Chip";

/** Raspberry text on a Raspberry tint. Used for late deals and overdue follow-ups. */
export function LateChip({ children = "Late" }: { children?: string }) {
  return (
    <Chip tint="var(--alert-tint)" color="var(--alert-text)">
      {children}
    </Chip>
  );
}
