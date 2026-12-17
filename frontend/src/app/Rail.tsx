import { Building2, Handshake, KanbanSquare, LayoutDashboard, Users } from "lucide-react";
import { NavLink } from "react-router-dom";
import styles from "./Rail.module.css";
import { ThemeToggle } from "./ThemeToggle";

const ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/organizations", label: "Orgs", icon: Building2 },
  { to: "/contacts", label: "Contacts", icon: Users },
  { to: "/deals", label: "Deals", icon: Handshake },
  { to: "/pipeline", label: "Pipeline", icon: KanbanSquare },
];

export function Rail() {
  return (
    <nav className={styles.rail} aria-label="Main">
      <div className={styles.mark} aria-hidden>
        A
      </div>
      {ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === "/"}
          className={({ isActive }) => [styles.item, isActive ? styles.active : ""].join(" ")}
        >
          <Icon size={20} aria-hidden />
          <span>{label}</span>
        </NavLink>
      ))}
      <div className={styles.bottom}>
        <ThemeToggle />
      </div>
    </nav>
  );
}
