import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { del, get, patch, post } from "../../api/client";
import { invalidateAfter, keys } from "../../api/keys";
import type { Organization, OrganizationDetail, OrganizationListItem } from "../../api/types";
import type { OrganizationFormValues } from "./schema";

export const useOrganizations = () =>
  useQuery({
    queryKey: keys.organizations,
    queryFn: () => get<OrganizationListItem[]>("/organizations"),
  });

export const useOrganization = (id: number) =>
  useQuery({
    queryKey: keys.organization(id),
    queryFn: () => get<OrganizationDetail>(`/organizations/${id}`),
  });

export function useSaveOrganization() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: { id?: number; values: OrganizationFormValues }) =>
      id
        ? patch<Organization>(`/organizations/${id}`, values)
        : post<Organization>("/organizations", values),
    onSuccess: (_data, { id }) => invalidateAfter(qc, { type: "organization", id }),
  });
}

export function useDeleteOrganization() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => del(`/organizations/${id}`),
    onSuccess: (_d, id) => invalidateAfter(qc, { type: "organization", id, deleted: true }),
  });
}
