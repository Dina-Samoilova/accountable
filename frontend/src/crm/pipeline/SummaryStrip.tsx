import type { Pipeline } from "../../api/types";
import { money } from "../../lib/format";
import { STAGE_COLOR, STAGE_LABEL, OPEN_STAGES } from "../deals/stages";
import styles from "./pipeline.module.css";

export function SummaryStrip({ board }: { board: Pipeline }) {
  const open = board.columns.filter((c) => OPEN_STAGES.includes(c.stage));
  return (
    <div className={styles.summary} aria-label="Pipeline summary">
      <dl className={styles.stats}>
        <div>
          <dt className="muted">Open value</dt>
          <dd className="num" data-testid="board-open-value">
            {money(board.open_value)}
          </dd>
        </div>
        <div>
          <dt className="muted">Expected revenue</dt>
          <dd className="num" data-testid="board-expected">
            {money(board.expected_revenue)}
          </dd>
        </div>
        <div>
          <dt className="muted">Open deals</dt>
          <dd className="num" data-testid="board-open-count">
            {board.open_count}
          </dd>
        </div>
        <div>
          <dt className="muted">Running late</dt>
          <dd
            className="num"
            data-testid="board-late"
            style={board.late_count ? { color: "var(--alert-text)" } : undefined}
          >
            {board.late_count}
          </dd>
        </div>
      </dl>
      <div className={styles.barWrap}>
        <div className={styles.bar} role="img" aria-label="Open value by stage">
          {open.map((c) => (
            <span
              key={c.stage}
              title={`${STAGE_LABEL[c.stage]}: ${money(c.total)}`}
              style={{ flexGrow: c.total, background: STAGE_COLOR[c.stage].solid }}
            />
          ))}
        </div>
        <p className="muted" aria-hidden>
          Open value by stage
        </p>
      </div>
    </div>
  );
}
