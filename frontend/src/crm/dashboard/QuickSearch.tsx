import { Search } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useContacts } from "../contacts/api";
import { useDeals } from "../deals/api";
import { useOrganizations } from "../organizations/api";
import { quickSearch } from "./searchRecords";
import styles from "./dashboard.module.css";

export function QuickSearch() {
  const navigate = useNavigate();
  const listId = useId();
  // The three lists are large, so they load when the search box is first used, not with the dashboard.
  const [wanted, setWanted] = useState(false);
  const { data: organizations } = useOrganizations({ enabled: wanted });
  const { data: contacts } = useContacts({ enabled: wanted });
  const { data: deals } = useDeals({ enabled: wanted });
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const groups = useMemo(
    () => quickSearch({ organizations, contacts, deals }, query),
    [organizations, contacts, deals, query],
  );
  const flat = groups.flatMap((g) => g.results);

  function pick(to: string) {
    setOpen(false);
    setQuery("");
    navigate(to);
  }

  return (
    <div className={styles.quick}>
      <label className={styles.quickBox}>
        <Search size={15} aria-hidden />
        <input
          type="search"
          role="combobox"
          aria-expanded={open && flat.length > 0}
          aria-controls={listId}
          aria-label="Quick search"
          placeholder="Find an organization, contact or deal"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => {
            setWanted(true);
            setOpen(true);
          }}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((i) => Math.min(i + 1, flat.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((i) => Math.max(i - 1, 0));
            } else if (e.key === "Enter" && flat[active]) {
              e.preventDefault();
              pick(flat[active].to);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
        />
      </label>
      {open && query.trim() !== "" && (
        <div id={listId} role="listbox" aria-label="Search results" className={styles.quickList}>
          {flat.length === 0 && <p className={`${styles.quickEmpty} muted`}>Nothing matches.</p>}
          {groups.map((g) => (
            <div key={g.type}>
              <p className={styles.quickGroup}>{g.title}</p>
              {g.results.map((r) => {
                const index = flat.indexOf(r);
                return (
                  <button
                    key={`${r.type}-${r.id}`}
                    type="button"
                    role="option"
                    aria-selected={index === active}
                    className={[
                      styles.quickOption,
                      index === active ? styles.quickActive : "",
                    ].join(" ")}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => pick(r.to)}
                  >
                    <span>{r.label}</span>
                    {r.detail && <span className="muted">{r.detail}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
