import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { get, post } from "../../api/client";
import { invalidateAfter, keys } from "../../api/keys";
import type { Deal, Pipeline } from "../../api/types";
import { todayLocal } from "../../lib/dates";
import { applyMove } from "./applyMove";
import type { Stage } from "../../api/types";

export type ClosedDays = "90" | "all";

export const usePipeline = (closedDays: ClosedDays) =>
  useQuery({
    queryKey: keys.pipeline(closedDays),
    queryFn: () => get<Pipeline>(`/pipeline?closed_days=${closedDays}`),
  });

export interface MoveRequest {
  dealId: number;
  dealName: string;
  stage: Stage;
  index: number;
  beforeId: number | null;
  afterId: number | null;
  /** Needed when a Won or Lost deal is reopened */
  closeDate?: string | null;
  /** Reopen moves wait for the server */
  optimistic: boolean;
}

/** Moves a card. The board changes at once, and goes back with a message if the server refuses. */
export function useMoveDeal(closedDays: ClosedDays) {
  const qc = useQueryClient();
  const key = keys.pipeline(closedDays);
  return useMutation({
    mutationFn: (m: MoveRequest) =>
      post<Deal>(`/deals/${m.dealId}/move`, {
        stage: m.stage,
        before_id: m.beforeId,
        after_id: m.afterId,
        close_date: m.closeDate ?? null,
      }),
    onMutate: async (m) => {
      await qc.cancelQueries({ queryKey: key });
      const snapshot = qc.getQueryData<Pipeline>(key);
      if (m.optimistic && snapshot) {
        qc.setQueryData(
          key,
          applyMove(snapshot, { dealId: m.dealId, stage: m.stage, index: m.index }, todayLocal()),
        );
      }
      return { snapshot };
    },
    onError: (err, m, context) => {
      if (context?.snapshot) qc.setQueryData(key, context.snapshot);
      toast.error(`${m.dealName} was not moved. ${err.message}`);
    },
    onSettled: () => invalidateAfter(qc, { type: "move" }),
  });
}
