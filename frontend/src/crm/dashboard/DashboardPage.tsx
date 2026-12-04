import { NotebookPen, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "../../components/Button";
import { PageHeader } from "../../components/PageHeader";
import { Panel } from "../../components/Panel";
import { format } from "date-fns";
import { toDate, todayLocal } from "../../lib/dates";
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
      <PageHeader title="Dashboard" hint={format(toDate(todayLocal()), "EEEE, MMM d, yyyy")}>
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
          <Panel flush className={styles.headlinePanel}>
            <div className={styles.headlineRow}>
              <HeadlinePanel headline={data.headline} />
              <div className={styles.headlineRight}>
                <div className={styles.headlineTitle}>
                  <h2>Open pipeline by stage</h2>
                  <p className="muted">value of open deals, with expected revenue</p>
                </div>
                <PipelineBlocks blocks={data.pipeline} />
              </div>
            </div>
          </Panel>

          <div className={styles.threeUp}>
            <Panel title="Revenue won" hint="by month, last 12 months">
              <RevenueChart months={data.months} />
            </Panel>
            <Panel title="Deals won" hint="by month, last 12 months">
              <WonChart months={data.months} />
            </Panel>
            <Panel title="Sales funnel" hint="value reaching each stage, 12 months">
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
