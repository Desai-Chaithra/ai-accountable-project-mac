/** Every query key and every hook, in one file, so invalidation is easy to see. */

import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";

import { api } from "./client";
import type {
  ActivityIn,
  Activity,
  ActivityPatch,
  Contact,
  ContactDetail,
  ContactIn,
  ContactOption,
  ContactPatch,
  Dashboard,
  Deal,
  DealDetail,
  DealIn,
  DealPatch,
  Organization,
  OrganizationDetail,
  OrganizationIn,
  OrganizationOption,
  OrganizationPatch,
  Pipeline,
  Stage,
  TableState,
} from "./types";

export const keys = {
  organizations: (state?: TableState) => ["organizations", state ?? null] as const,
  organization: (id: number) => ["organizations", id] as const,
  contacts: (state?: TableState) => ["contacts", state ?? null] as const,
  contact: (id: number) => ["contacts", id] as const,
  deals: (state?: TableState) => ["deals", state ?? null] as const,
  deal: (id: number) => ["deals", id] as const,
  dashboard: () => ["dashboard"] as const,
  pipeline: () => ["pipeline"] as const,
  organizationOptions: () => ["options", "organizations"] as const,
  contactOptions: () => ["options", "contacts"] as const,
};

const LIST_ROOTS = [
  ["organizations"],
  ["contacts"],
  ["deals"],
  ["dashboard"],
  ["pipeline"],
  ["options"],
] as const;

/** After a write, every list may have changed: one place to say so. */
function refresh(client: QueryClient) {
  for (const root of LIST_ROOTS) {
    void client.invalidateQueries({ queryKey: root });
  }
}

type List<T> = { items: T[]; total: number };

// ------------------------------------------------------------------ reading

export function useOrganizations(state: TableState) {
  return useQuery({
    queryKey: keys.organizations(state),
    queryFn: () => api.get<List<Organization>>("/organizations", state),
  });
}

export function useOrganization(id: number) {
  return useQuery({
    queryKey: keys.organization(id),
    queryFn: () => api.get<OrganizationDetail>(`/organizations/${id}`),
    enabled: Number.isFinite(id),
  });
}

export function useContacts(state: TableState) {
  return useQuery({
    queryKey: keys.contacts(state),
    queryFn: () => api.get<List<Contact>>("/contacts", state),
  });
}

export function useContact(id: number) {
  return useQuery({
    queryKey: keys.contact(id),
    queryFn: () => api.get<ContactDetail>(`/contacts/${id}`),
    enabled: Number.isFinite(id),
  });
}

export function useDeals(state: TableState) {
  return useQuery({
    queryKey: keys.deals(state),
    queryFn: () => api.get<List<Deal>>("/deals", state),
  });
}

export function useDeal(id: number) {
  return useQuery({
    queryKey: keys.deal(id),
    queryFn: () => api.get<DealDetail>(`/deals/${id}`),
    enabled: Number.isFinite(id),
  });
}

export function useDashboard() {
  return useQuery({
    queryKey: keys.dashboard(),
    queryFn: () => api.get<Dashboard>("/dashboard"),
  });
}

export function usePipeline() {
  return useQuery({
    queryKey: keys.pipeline(),
    queryFn: () => api.get<Pipeline>("/pipeline"),
  });
}

export function useOrganizationOptions() {
  return useQuery({
    queryKey: keys.organizationOptions(),
    queryFn: () =>
      api.get<{ items: OrganizationOption[] }>("/options/organizations"),
  });
}

export function useContactOptions() {
  return useQuery({
    queryKey: keys.contactOptions(),
    queryFn: () => api.get<{ items: ContactOption[] }>("/options/contacts"),
  });
}

// ------------------------------------------------------------------ writing

export function useCreateOrganization() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: OrganizationIn) => api.post<Organization>("/organizations", body),
    onSuccess: () => refresh(client),
  });
}

export function useUpdateOrganization(id: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: OrganizationPatch) =>
      api.patch<Organization>(`/organizations/${id}`, body),
    onSuccess: () => refresh(client),
  });
}

export function useDeleteOrganization() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete<{ deleted: boolean }>(`/organizations/${id}`),
    onSuccess: () => refresh(client),
  });
}

export function useCreateContact() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: ContactIn) => api.post<Contact>("/contacts", body),
    onSuccess: () => refresh(client),
  });
}

export function useUpdateContact(id: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: ContactPatch) => api.patch<Contact>(`/contacts/${id}`, body),
    onSuccess: () => refresh(client),
  });
}

export function useDeleteContact() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete<{ deleted: boolean }>(`/contacts/${id}`),
    onSuccess: () => refresh(client),
  });
}

export function useCreateDeal() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: DealIn) => api.post<Deal>("/deals", body),
    onSuccess: () => refresh(client),
  });
}

export function useUpdateDeal(id: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: DealPatch) => api.patch<Deal>(`/deals/${id}`, body),
    onSuccess: () => refresh(client),
  });
}

export function useDeleteDeal() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete<{ deleted: boolean }>(`/deals/${id}`),
    onSuccess: () => refresh(client),
  });
}

/** Moving a card refreshes the board and dashboard, not the detail pages. */
export function useMoveDeal() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: number; stage: Stage; index: number }) =>
      api.patch<{ deal: Deal }>(`/deals/${input.id}/move`, {
        stage: input.stage,
        index: input.index,
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: keys.pipeline() });
      void client.invalidateQueries({ queryKey: keys.dashboard() });
    },
  });
}

export function useCreateActivity() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: ActivityIn) => api.post<Activity>("/activities", body),
    onSuccess: () => refresh(client),
  });
}

export function useUpdateActivity(id: number) {  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: ActivityPatch) => api.patch<Activity>(`/activities/${id}`, body),
    onSuccess: () => refresh(client),
  });
}

export function useDeleteActivity() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete<{ deleted: boolean }>(`/activities/${id}`),
    onSuccess: () => refresh(client),
  });
}

/** The dashboard and a timeline can tick the same follow-up off. */
export function useToggleFollowUp() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: number; done: boolean }) =>
      api.patch<Activity>(`/activities/${input.id}`, { follow_up_done: input.done }),
    onSuccess: () => refresh(client),
  });
}
