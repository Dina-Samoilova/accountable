import type { Person } from "../api/types";
import { dateOfMoment } from "../lib/format";

/** A person's name, with the email on hover because two people can share a name. */
export function PersonName({ person }: { person: Person }) {
  return <span title={person.email ?? undefined}>{person.name}</span>;
}

/** "Jane Smith, Dec 4, 2026" */
export function PersonAndDate({ person, at }: { person: Person; at: string }) {
  return (
    <span>
      <PersonName person={person} />, <span className="num">{dateOfMoment(at)}</span>
    </span>
  );
}
