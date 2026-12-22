import { Route, Routes } from "react-router-dom";
import { ContactPage } from "../crm/contacts/ContactPage";
import { ContactsList } from "../crm/contacts/ContactsList";
import { DashboardPage } from "../crm/dashboard/DashboardPage";
import { DealPage } from "../crm/deals/DealPage";
import { DealsList } from "../crm/deals/DealsList";
import { OrganizationPage } from "../crm/organizations/OrganizationPage";
import { OrganizationsList } from "../crm/organizations/OrganizationsList";
import { PipelinePage } from "../crm/pipeline/PipelinePage";
import { NotFound } from "./NotFound";
import { Rail } from "./Rail";
import { TopBar } from "./TopBar";
import styles from "./App.module.css";

export function App() {
  return (
    <div className={styles.shell}>
      <Rail />
      <div className={styles.content}>
        <TopBar />
        <main className={styles.main}>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/organizations" element={<OrganizationsList />} />
            <Route path="/organizations/:id" element={<OrganizationPage />} />
            <Route path="/contacts" element={<ContactsList />} />
            <Route path="/contacts/:id" element={<ContactPage />} />
            <Route path="/deals" element={<DealsList />} />
            <Route path="/deals/:id" element={<DealPage />} />
            <Route path="/pipeline" element={<PipelinePage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
