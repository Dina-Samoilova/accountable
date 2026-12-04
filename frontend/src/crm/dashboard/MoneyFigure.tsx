import * as Tooltip from "@radix-ui/react-tooltip";
import { money, moneyShort } from "../../lib/format";
import styles from "./dashboard.module.css";

/** A dollar total. $1,000,000 and over use the short form, with the full figure in a tooltip. */
export function MoneyFigure({
  value,
  className,
  testId,
}: {
  value: number;
  className?: string;
  testId?: string;
}) {
  const short = moneyShort(value);
  const full = money(value);
  if (short === full) {
    return (
      <span className={`num ${className ?? ""}`} data-testid={testId}>
        {full}
      </span>
    );
  }
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button
          type="button"
          className={`num ${className ?? ""} ${styles.hasTip}`}
          data-testid={testId}
        >
          {short}
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className={styles.tip} sideOffset={6} data-testid="money-tooltip">
          {full}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
