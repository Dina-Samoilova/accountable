import * as Tooltip from "@radix-ui/react-tooltip";
import type { Dashboard } from "../../api/types";
import { money, moneyShort, pluralize } from "../../lib/format";
import { STAGE_COLOR, STAGE_LABEL } from "../deals/stages";
import styles from "./dashboard.module.css";

/** Centred bars that narrow from New to Won. Right side: the value that reached each stage, and the share kept from the stage before. */
export function Funnel({ steps }: { steps: Dashboard["funnel"] }) {
  const top = steps[0]?.value ?? 0;
  return (
    <ul className={styles.funnel} data-testid="funnel" aria-label="Sales funnel">
      {steps.map((s, i) => {
        const width = top > 0 ? Math.max((s.value / top) * 100, 22) : 22;
        return (
          <li key={s.stage} className={styles.funnelRow} data-testid={`funnel-${s.stage}`}>
            <div className={styles.funnelTrack}>
              <Tooltip.Root>
                <Tooltip.Trigger asChild>
                  <button
                    type="button"
                    className={styles.funnelBar}
                    style={{
                      width: `${width}%`,
                      background: STAGE_COLOR[s.stage].solid,
                      color: STAGE_COLOR[s.stage].text,
                    }}
                  >
                    {STAGE_LABEL[s.stage]}
                  </button>
                </Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Content className={styles.tip} sideOffset={6}>
                    {STAGE_LABEL[s.stage]}: {pluralize(s.count, "deal")}, {money(s.value)}
                    {s.share !== null && ` (${s.share}% of the stage before)`}
                  </Tooltip.Content>
                </Tooltip.Portal>
              </Tooltip.Root>
            </div>
            <div className={styles.funnelFigures}>
              <span className="num">{moneyShort(s.value)}</span>
              <span className={`muted ${styles.funnelShare}`}>
                {s.share === null
                  ? "Deals created"
                  : `${s.share}% from ${STAGE_LABEL[steps[i - 1].stage]}`}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
