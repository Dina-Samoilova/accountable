import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { del, get, patch, post } from "../../api/client";
import { invalidateAfter, keys } from "../../api/keys";
import type { Contact, ContactDetail } from "../../api/types";
import type { ContactFormValues } from "./schema";

/** Pass `enabled: false` to wait, for example until a search box is used. */
export const useContacts = (options: { enabled?: boolean } = {}) =>
  useQuery({
    queryKey: keys.contacts,
    queryFn: () => get<Contact[]>("/contacts"),
    enabled: options.enabled ?? true,
  });

export const useContact = (id: number) =>
  useQuery({ queryKey: keys.contact(id), queryFn: () => get<ContactDetail>(`/contacts/${id}`) });

export function useSaveContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: { id?: number; values: ContactFormValues }) =>
      id ? patch<Contact>(`/contacts/${id}`, values) : post<Contact>("/contacts", values),
    onSuccess: (_d, { id }) => invalidateAfter(qc, { type: "contact", id }),
  });
}

export function useDeleteContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => del(`/contacts/${id}`),
    onSuccess: (_d, id) => invalidateAfter(qc, { type: "contact", id, deleted: true }),
  });
}
