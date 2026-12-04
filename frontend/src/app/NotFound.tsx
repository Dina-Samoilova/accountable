import { Link } from "react-router-dom";
import { PageHeader } from "../components/PageHeader";
import { Panel } from "../components/Panel";

export function NotFound() {
  return (
    <>
      <PageHeader title="Page not found" />
      <Panel>
        <p>There is nothing at this address.</p>
        <p style={{ marginTop: 8 }}>
          <Link to="/">Back to the dashboard</Link>
        </p>
      </Panel>
    </>
  );
}
