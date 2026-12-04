import { Search } from "lucide-react";
import styles from "./SearchBox.module.css";

interface Props {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  className?: string;
}

export function SearchBox({
  value,
  onChange,
  placeholder = "Search",
  label = "Search",
  className,
}: Props) {
  return (
    <label className={[styles.box, className].filter(Boolean).join(" ")}>
      <Search size={15} aria-hidden />
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
