import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { get } from "../../api/client";
import { keys } from "../../api/keys";
import type { SearchResults } from "../../api/types";

const PAUSE_MS = 200;

function useAfterPause(value: string): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}

/**
 * Searches once the person stops typing. Each text is a query of its own, so a late answer to an earlier
 * one is never shown. The last results stay up, not current, until the new ones arrive.
 */
export function useRecordSearch(text: string) {
  const typed = text.trim();
  const query = useAfterPause(typed);
  const { data, isError, isPlaceholderData } = useQuery({
    queryKey: keys.search(query),
    queryFn: () => get<SearchResults>(`/search?q=${encodeURIComponent(query)}`),
    enabled: query !== "",
    placeholderData: keepPreviousData,
    // Always asked again, because a record can be renamed or deleted between two searches
    staleTime: 0,
    gcTime: 0,
  });
  const isCurrent = query === typed && !isPlaceholderData;
  return { data, isError: isError && isCurrent, isCurrent };
}
