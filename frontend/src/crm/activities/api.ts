import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { del, get, patch, post } from "../../api/client";
import { invalidateAfter, keys } from "../../api/keys";
import type { Activity, TimelineKind, TimelinePage } from "../../api/types";

export function useTimeline(kind: TimelineKind, id: number) {
  return useInfiniteQuery({
    queryKey: keys.timeline(kind, id),
    queryFn: ({ pageParam }) =>
      get<TimelinePage>(
        `/${kind}/${id}/timeline${pageParam ? `?cursor=${encodeURIComponent(pageParam)}` : ""}`,
      ),
    initialPageParam: "" as string,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });
}

export interface ActivityPayload {
  kind: string;
  description: string;
  date: string;
  follow_up_date: string | null;
  contact_id?: number | null;
  deal_id?: number | null;
}

export function useSaveActivity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: { id?: number; values: ActivityPayload }) =>
      id ? patch<Activity>(`/activities/${id}`, values) : post<Activity>("/activities", values),
    onSuccess: () => invalidateAfter(qc, { type: "activity" }),
  });
}

export function useDeleteActivity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => del(`/activities/${id}`),
    onSuccess: () => invalidateAfter(qc, { type: "activity" }),
  });
}

export function useSetDone() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) =>
      patch<Activity>(`/activities/${id}/done`, { done }),
    onSuccess: () => invalidateAfter(qc, { type: "activity" }),
  });
}
