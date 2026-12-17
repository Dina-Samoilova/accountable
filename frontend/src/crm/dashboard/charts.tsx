import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Dashboard } from "../../api/types";
import { money, moneyShort, month } from "../../lib/format";
import styles from "./dashboard.module.css";

const INFO = "var(--info)";
const INK = "var(--ink)";
const AXIS = { fontFamily: "JetBrains Mono, monospace", fontSize: 11, fill: "var(--axis)" };

interface ChartTipProps {
  active?: boolean;
  payload?: readonly { value?: number }[];
  label?: string | number;
  format: (value: number) => string;
}

function ChartTip({ active, payload, label, format }: ChartTipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className={styles.chartTip} data-testid="chart-tooltip">
      <p className={styles.chartTipLabel}>{month(String(label))}</p>
      <p className="num">{format(payload[0]?.value ?? 0)}</p>
    </div>
  );
}

const compactMoney = (v: number) =>
  v >= 1000 ? `$${Math.round(v / 100) / 10}k`.replace(".0k", "k") : `$${v}`;

export function RevenueChart({ months }: { months: Dashboard["months"] }) {
  const best = months.reduce((a, b) => (b.revenue > a.revenue ? b : a), months[0]);
  return (
    <div className={styles.chart} data-testid="revenue-chart">
      <ResponsiveContainer width="100%" height={210}>
        <AreaChart data={months} margin={{ top: 22, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis
            dataKey="month"
            tickFormatter={(m) => month(m, true)}
            tick={AXIS}
            axisLine={false}
            tickLine={false}
            interval={0}
          />
          <YAxis
            tick={AXIS}
            axisLine={false}
            tickLine={false}
            width={44}
            tickFormatter={compactMoney}
          />
          <Tooltip
            content={<ChartTip format={money} />}
            cursor={{ stroke: INFO, strokeOpacity: 0.3 }}
          />
          <Area
            type="linear"
            dataKey="revenue"
            stroke={INFO}
            strokeWidth={2.5}
            fill={INFO}
            fillOpacity={0.12}
            dot={{ r: 3, fill: "var(--panel)", stroke: INFO, strokeWidth: 2 }}
            activeDot={{ r: 5, fill: INFO, stroke: "var(--panel)", strokeWidth: 2 }}
            isAnimationActive={false}
          />
          {best && best.revenue > 0 && (
            <ReferenceDot
              x={best.month}
              y={best.revenue}
              r={0}
              ifOverflow="visible"
              label={{
                value: moneyShort(best.revenue),
                position: "top",
                style: { ...AXIS, fill: INK, fontWeight: 500 },
              }}
            />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function WonChart({ months }: { months: Dashboard["months"] }) {
  return (
    <div className={styles.chart} data-testid="won-chart">
      <ResponsiveContainer width="100%" height={210}>
        <BarChart data={months} margin={{ top: 22, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis
            dataKey="month"
            tickFormatter={(m) => month(m, true)}
            tick={AXIS}
            axisLine={false}
            tickLine={false}
            interval={0}
          />
          <YAxis tick={AXIS} axisLine={false} tickLine={false} width={28} allowDecimals={false} />
          <Tooltip
            content={<ChartTip format={(v: number) => `${v} ${v === 1 ? "deal" : "deals"} won`} />}
            cursor={{ fill: "var(--chart-cursor)" }}
          />
          <Bar
            dataKey="count"
            fill={INK}
            radius={[4, 4, 0, 0]}
            maxBarSize={22}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
