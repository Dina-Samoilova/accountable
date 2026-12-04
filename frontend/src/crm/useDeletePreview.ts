import { useQuery } from "@tanstack/react-query";
import { get } from "../api/client";
import type { DeletePreview } from "../api/types";

/** Counts for the confirm dialog. Only loads while `path` is set, such as "/deals/4". */
export function useDeletePreview(path: string | null) {
  return useQuery({
    queryKey: ["delete-preview", path],
    queryFn: () => get<DeletePreview>(`${path}/delete-preview`),
    enabled: path !== null,
    staleTime: 0,
    gcTime: 0,
  });
}
