import { RecordSearch } from "../crm/search/RecordSearch";
import styles from "./TopBar.module.css";
import { UserMenu } from "./UserMenu";

/** Across the content area on every page. */
export function TopBar() {
  return (
    <header className={styles.bar}>
      <RecordSearch />
      <UserMenu />
    </header>
  );
}
