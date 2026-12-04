import { NotebookPen, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "../../components/Button";
import { PageHeader } from "../../components/PageHeader";
import { Panel } from "../../components/Panel";
import { todayLocal } from "../../lib/dates";
import { date } from "../../lib/format";
import { ActivityForm } from "../activities/ActivityForm";
import { DealForm } from "../deals/DealForm";
import { useDashboard } from "./api";
import { RevenueChart, WonChart } from "./charts";
import { Funnel } from "./Funnel";
import { FollowUps } from "./FollowUps";
import { HeadlinePanel } from "./HeadlinePanel";
import { PipelineBlocks } from "./PipelineBlocks";
import { QuickSearch } from "./QuickSearch";
import { RecentActivity } from "./RecentActivity";
import styles from "./dashboard.module.css";

export function DashboardPage() {
  const { data, isPending, isError } = useDashboard();
  const [logging, setLogging] = useState(false);
  const [adding, setAdding] = useState(false);

  return (
    <>
      <PageHeader title="Dashboard" hint={date(todayLocal())}>
        <QuickSearch />
        <Button icon={<NotebookPen size={15} />} onClick={() => setLogging(true)}>
          Log activity
        </Button>
        <Button variant="primary" icon={<Plus size={16} />} onClick={() => setAdding(true)}>
          Add deal
        </Button>
      </PageHeader>

      {isPending ? (
        <p className="muted">Loading...</p>
      ) : isError || !data ? (
        <p role="alert">The dashboard did not load.</p>
      ) : (
        <div className={styles.grid}>
          <Panel className={styles.headlinePanel}>
            <div className={styles.headlineRow}>
              <HeadlinePanel headline={data.headline} />
              <div className={styles.headlineRight}>
                <h2>Open pipeline by stage</h2>
                <PipelineBlocks blocks={data.pipeline} />
              </div>
            </div>
          </Panel>

          <div className={styles.threeUp}>
            <Panel title="Revenue won by month">
              <RevenueChart months={data.months} />
            </Panel>
            <Panel title="Deals won by month">
              <WonChart months={data.months} />
            </Panel>
            <Panel title="Sales funnel">
              <Funnel steps={data.funnel} />
            </Panel>
          </div>

          <div className={styles.twoUp}>
            <FollowUps items={data.follow_ups} />
            <RecentActivity items={data.recent_activity} />
          </div>
        </div>
      )}

      {logging && <ActivityForm open onOpenChange={setLogging} />}
      {adding && <DealForm open onOpenChange={setAdding} />}
    </>
  );
}
