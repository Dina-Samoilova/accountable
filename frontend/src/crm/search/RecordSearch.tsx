import { Search } from "lucide-react";
import { type KeyboardEvent, useId, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { SearchResult, SearchResults } from "../../api/types";
import { useRecordSearch } from "./api";
import styles from "./search.module.css";

const MAX_LENGTH = 100; // the most the API accepts

const GROUPS = [
  { kind: "organizations", title: "Organizations" },
  { kind: "contacts", title: "Contacts" },
  { kind: "deals", title: "Deals" },
] as const;

interface Option extends SearchResult {
  to: string;
}

interface Group {
  title: string;
  options: Option[];
}

function groupsOf(results: SearchResults | undefined): Group[] {
  if (!results) return [];
  return GROUPS.map(({ kind, title }) => ({
    title,
    options: results[kind].map((found) => ({ ...found, to: `/${kind}/${found.id}` })),
  })).filter((group) => group.options.length > 0);
}

/** The search box in the top bar. Finds any organization, contact or deal by name. */
export function RecordSearch() {
  const navigate = useNavigate();
  const listId = useId();
  const [text, setText] = useState("");
  const [isOpen, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const { data, isError, isCurrent } = useRecordSearch(text);

  const groups = groupsOf(data);
  const options = groups.flatMap((group) => group.options);
  const isShown = isOpen && text.trim() !== "";
  const optionId = (option: Option) => `${listId}${option.to}`;

  function open(option: Option) {
    setOpen(false);
    setText("");
    navigate(option.to);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") return setOpen(false);
    if (!isShown || options.length === 0) return;
    if (event.key === "ArrowDown") setActive((i) => Math.min(i + 1, options.length - 1));
    else if (event.key === "ArrowUp") setActive((i) => Math.max(i - 1, 0));
    // Results of an earlier search may still be showing: Enter waits for the right ones
    else if (event.key === "Enter" && isCurrent && options[active]) open(options[active]);
    else return;
    event.preventDefault();
  }

  return (
    <div className={styles.search}>
      <label className={styles.box}>
        <Search size={15} aria-hidden />
        <input
          type="search"
          role="combobox"
          autoComplete="off"
          aria-expanded={isShown && options.length > 0}
          aria-controls={listId}
          aria-activedescendant={isShown && options[active] ? optionId(options[active]) : undefined}
          aria-label="Find an organization, contact or deal"
          placeholder="Find an organization, contact or deal"
          maxLength={MAX_LENGTH}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
        />
      </label>
      {isShown && isError && (
        <p role="alert" className={`${styles.popup} ${styles.message}`}>
          Search isn't working. Try again.
        </p>
      )}
      {isShown && isCurrent && data && options.length === 0 && (
        <p role="status" className={`${styles.popup} ${styles.message} muted`}>
          Nothing matches.
        </p>
      )}
      {isShown && options.length > 0 && (
        <div id={listId} role="listbox" aria-label="Search results" className={styles.popup}>
          {groups.map((group) => (
            <div key={group.title} role="group" aria-label={group.title}>
              <p className={styles.title}>{group.title}</p>
              {group.options.map((option) => {
                const isActive = option === options[active];
                return (
                  <button
                    key={option.to}
                    id={optionId(option)}
                    ref={isActive ? (el) => el?.scrollIntoView({ block: "nearest" }) : null}
                    title={option.name}
                    type="button"
                    role="option"
                    tabIndex={-1}
                    aria-selected={isActive}
                    className={[styles.option, isActive ? styles.active : ""].join(" ")}
                    onMouseDown={(event) => event.preventDefault()} // keeps the box in focus
                    onMouseEnter={() => setActive(options.indexOf(option))}
                    onClick={() => open(option)}
                  >
                    <span className={styles.name}>{option.name}</span>
                    {option.detail && (
                      <span className={`${styles.detail} muted`}>{option.detail}</span>
                    )}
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
