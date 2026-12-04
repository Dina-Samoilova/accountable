import { Link } from "react-router-dom";
import styles from "./DuplicateNotice.module.css";

interface Props {
  to: string;
  existing: { id: number; name: string; message: string };
}

/** "Acme Corp already exists." with the existing record's name as a link. */
export function DuplicateNotice({ to, existing }: Props) {
  const rest = existing.message.startsWith(existing.name)
    ? existing.message.slice(existing.name.length)
    : null;
  return (
    <p role="alert" className={styles.notice}>
      {rest !== null ? (
        <>
          <Link to={`${to}/${existing.id}`}>{existing.name}</Link>
          {rest}
        </>
      ) : (
        <>
          {existing.message} <Link to={`${to}/${existing.id}`}>View {existing.name}</Link>
        </>
      )}
    </p>
  );
}
