import type { Dashboard } from "../../api/types";
import { percent, pluralize } from "../../lib/format";
import { MoneyFigure } from "./MoneyFigure";
import styles from "./dashboard.module.css";

export function HeadlinePanel({ headline }: { headline: Dashboard["headline"] }) {
  return (
    <div className={styles.headline} data-testid="headline">
      <p className={styles.headlineLabel}>Expected revenue</p>
      <p className={styles.headlineFigure}>
        <MoneyFigure value={headline.expected_revenue} testId="headline-expected" />
      </p>
      <p className={styles.headlineSub}>
        from <MoneyFigure value={headline.open_value} testId="headline-open-value" /> across{" "}
        <span className="num" data-testid="headline-open-count">
          {headline.open_count}
        </span>{" "}
        open {headline.open_count === 1 ? "deal" : "deals"}
      </p>
      <dl className={styles.headlineStats}>
        <div>
          <dt>Won this month</dt>
          <dd>
            <MoneyFigure value={headline.won_this_month} testId="headline-won" />
          </dd>
        </div>
        <div>
          <dt>Win rate, 90 days</dt>
          <dd className="num" data-testid="headline-win-rate">
            {headline.win_rate === null ? (
              <span className={styles.noData}>No closed deals</span>
            ) : (
              percent(headline.win_rate)
            )}
          </dd>
        </div>
        <div>
          <dt>Running late</dt>
          <dd
            className={`num ${styles.lateFigure}`}
            data-testid="headline-late"
            aria-label={pluralize(headline.late_count, "deal")}
          >
            {headline.late_count}
          </dd>
        </div>
      </dl>
    </div>
  );
}
