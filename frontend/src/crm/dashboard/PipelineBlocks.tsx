import type { Dashboard } from "../../api/types";
import { money } from "../../lib/format";
import { STAGE_COLOR, STAGE_LABEL } from "../deals/stages";
import { MoneyFigure } from "./MoneyFigure";
import styles from "./dashboard.module.css";

/** One block per open stage, sized by value, with the stage name written on it. */
export function PipelineBlocks({ blocks }: { blocks: Dashboard["pipeline"] }) {
  const total = blocks.reduce((s, b) => s + b.value, 0);
  return (
    <div className={styles.blocksWrap} data-testid="pipeline-blocks">
      <div className={styles.blocks}>
        {blocks.map((b) => (
          <div
            key={b.stage}
            className={styles.blockColumn}
            style={{ flexGrow: total > 0 ? Math.max(b.value, total * 0.12) : 1 }}
            data-testid={`pipeline-block-${b.stage}`}
          >
            <div
              className={styles.block}
              style={{ background: STAGE_COLOR[b.stage].solid, color: STAGE_COLOR[b.stage].text }}
              title={`${STAGE_LABEL[b.stage]}: ${money(b.value)}`}
            >
              {STAGE_LABEL[b.stage]}
            </div>
            <p className={styles.blockValue}>
              <MoneyFigure value={b.value} />
            </p>
            <p className={`${styles.blockSub} muted num`} style={{ whiteSpace: "nowrap" }}>
              {b.count} {b.count === 1 ? "deal" : "deals"} &middot; {money(b.expected)} exp.
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
