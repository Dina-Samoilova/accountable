import { useMemo } from "react";

type Text = string | number | null | undefined;

/**
 * Builds a lowercased search text for each row once, and returns a function
 * that filters on it. Every word in the query has to appear somewhere in the row.
 */
export function makeSearcher<T>(rows: T[], textOf: (row: T) => Text[]): (query: string) => T[] {
  const haystacks = rows.map((row) =>
    textOf(row)
      .filter((t) => t !== null && t !== undefined)
      .join(" \u0001 ")
      .toLowerCase(),
  );
  return (query: string) => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return rows;
    const out: T[] = [];
    for (let i = 0; i < rows.length; i++) {
      const hay = haystacks[i];
      if (words.every((w) => hay.includes(w))) out.push(rows[i]);
    }
    return out;
  };
}

export function useSearch<T>(
  rows: T[] | undefined,
  textOf: (row: T) => Text[],
  query: string,
): T[] {
  // textOf is expected to be a stable module-level function.
  const searcher = useMemo(() => makeSearcher(rows ?? [], textOf), [rows, textOf]);
  return useMemo(() => searcher(query), [searcher, query]);
}
