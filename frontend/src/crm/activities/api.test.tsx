import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, vi } from "vitest";
import { makeEntry, stubApi } from "../../test-utils";
import { useDeleteActivity, useSaveActivity, useSetDone, useTimeline } from "./api";

afterEach(() => vi.unstubAllGlobals());

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

describe("activity api hooks", () => {
  it("reads a timeline and follows its cursor", async () => {
    const pages = [
      { body: { items: [makeEntry({ id: 1 })], next_cursor: "a b" } },
      { body: { items: [makeEntry({ id: 2 })], next_cursor: null } },
    ];
    stubApi({ "GET /contacts/5/timeline": () => pages.shift() ?? { status: 500 } });
    const { result } = renderHook(() => useTimeline("contacts", 5), { wrapper });
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));
    await result.current.fetchNextPage();
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2));
    expect(vi.mocked(fetch).mock.calls.map(([url]) => url)).toEqual([
      "/api/contacts/5/timeline",
      "/api/contacts/5/timeline?cursor=a%20b",
    ]);
  });

  it("creates when there is no id and updates when there is one", async () => {
    const calls = stubApi({
      "POST /activities": { body: makeEntry() },
      "PATCH /activities/9": { body: makeEntry() },
    });
    const { result } = renderHook(() => useSaveActivity(), { wrapper });
    const values = { kind: "note", description: "x", date: "2026-01-01", follow_up_date: null };
    await result.current.mutateAsync({ values });
    await result.current.mutateAsync({ id: 9, values });
    expect(calls.map((c) => c.key)).toEqual(["POST /activities", "PATCH /activities/9"]);
  });

  it("deletes and sets done", async () => {
    const calls = stubApi({
      "DELETE /activities/3": { status: 204 },
      "PATCH /activities/3/done": { body: makeEntry() },
    });
    const remove = renderHook(() => useDeleteActivity(), { wrapper });
    await remove.result.current.mutateAsync(3);
    const done = renderHook(() => useSetDone(), { wrapper });
    await done.result.current.mutateAsync({ id: 3, done: true });
    expect(calls).toEqual([
      { key: "DELETE /activities/3", body: undefined },
      { key: "PATCH /activities/3/done", body: { done: true } },
    ]);
  });
});
