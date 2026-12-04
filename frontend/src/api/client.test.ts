import { ApiError, apiFetch } from "./client";

function reply(status: number, body?: unknown) {
  return vi.fn().mockImplementation(
    async () => new Response(body === undefined ? null : JSON.stringify(body), { status }),
  );
}

async function fail(call: Promise<unknown>): Promise<ApiError> {
  try {
    await call;
  } catch (e) {
    return e as ApiError;
  }
  throw new Error("The call was expected to fail");
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("apiFetch", () => {
  it("sends X-Client-Date, the local date, on every request", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 4, 22, 0));
    const fetchMock = reply(200, { ok: true });
    vi.stubGlobal("fetch", fetchMock);
    await apiFetch("/deals");
    await apiFetch("/deals", { method: "POST", body: { name: "x" } });
    for (const call of fetchMock.mock.calls) {
      expect((call[1] as RequestInit).headers).toMatchObject({ "X-Client-Date": "2026-12-04" });
    }
    expect(fetchMock.mock.calls[0][0]).toBe("/api/deals");
  });

  it("sends a JSON body", async () => {
    const fetchMock = reply(200, {});
    vi.stubGlobal("fetch", fetchMock);
    await apiFetch("/deals", { method: "POST", body: { name: "x" } });
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.method).toBe("POST");
    expect(init.body).toBe('{"name":"x"}');
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
  });

  it("returns null for an empty 204", async () => {
    vi.stubGlobal("fetch", reply(204));
    expect(await apiFetch("/deals/1", { method: "DELETE" })).toBeNull();
  });

  it("turns a 422 into an ApiError with the field messages", async () => {
    vi.stubGlobal("fetch", reply(422, { errors: { name: "Add a name", email: "Bad" } }));
    const err = await fail(apiFetch("/contacts"));
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(422);
    expect(err.errors).toEqual({ name: "Add a name", email: "Bad" });
  });

  it("turns a 409 into an ApiError with the existing record", async () => {
    vi.stubGlobal("fetch", reply(409, { id: 7, name: "Acme Corp", message: "Acme Corp already exists." }));
    const err = await fail(apiFetch("/organizations"));
    expect(err.status).toBe(409);
    expect(err.message).toBe("Acme Corp already exists.");
    expect(err.existing).toEqual({ id: 7, name: "Acme Corp" });
  });

  it("turns 404 and 403 into an ApiError with the message", async () => {
    vi.stubGlobal("fetch", reply(404, { message: "Deal not found" }));
    const notFound = await fail(apiFetch("/deals/9"));
    expect(notFound.status).toBe(404);
    expect(notFound.message).toBe("Deal not found");
    vi.stubGlobal("fetch", reply(403, { message: "Automatic entries can't be changed" }));
    const forbidden = await fail(apiFetch("/activities/1"));
    expect(forbidden.status).toBe(403);
  });

  it("gives a plain message for other failures", async () => {
    vi.stubGlobal("fetch", reply(500, "oops"));
    const err = await fail(apiFetch("/deals"));
    expect(err).toBeInstanceOf(ApiError);
    expect(err.message).toBe("Something went wrong. Try again.");
  });
});
