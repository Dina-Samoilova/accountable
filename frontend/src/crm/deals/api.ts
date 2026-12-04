import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { del, get, patch, post } from "../../api/client";
import { invalidateAfter, keys } from "../../api/keys";
import type { Deal } from "../../api/types";
import type { DealFormValues } from "./schema";

/** Pass `enabled: false` to wait, for example until a search box is used. */
export const useDeals = (options: { enabled?: boolean } = {}) =>
  useQuery({
    queryKey: keys.deals,
    queryFn: () => get<Deal[]>("/deals"),
    enabled: options.enabled ?? true,
  });

export const useDeal = (id: number) =>
  useQuery({ queryKey: keys.deal(id), queryFn: () => get<Deal>(`/deals/${id}`) });

function payload(values: DealFormValues) {
  return {
    ...values,
    close_date: values.close_date === "" ? null : values.close_date,
  };
}

export function useSaveDeal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: { id?: number; values: DealFormValues }) =>
      id ? patch<Deal>(`/deals/${id}`, payload(values)) : post<Deal>("/deals", payload(values)),
    onSuccess: (_d, { id }) => invalidateAfter(qc, { type: "deal", id }),
  });
}

export function useDeleteDeal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => del(`/deals/${id}`),
    onSuccess: (_d, id) => invalidateAfter(qc, { type: "deal", id, deleted: true }),
  });
}
