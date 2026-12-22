import * as auth from "./auth";
import { ApiError, apiFetch } from "./client";

beforeEach(() => {
  vi.spyOn(auth, "currentToken").mockResolvedValue("the-token");
  vi.spyOn(auth, "endSession").mockResolvedValue();
});

function reply(status: number, body?: unknown) {
  return vi
    .fn()
    .mockImplementation(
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
    vi.stubGlobal(
      "fetch",
      reply(409, { id: 7, name: "Acme Corp", message: "Acme Corp already exists." }),
    );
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

describe("the sign-in token", () => {
  it("goes with every request", async () => {
    const fetchMock = reply(200, {});
    vi.stubGlobal("fetch", fetchMock);
    await apiFetch("/deals");
    await apiFetch("/deals/1", { method: "DELETE" });
    for (const [, init] of fetchMock.mock.calls) {
      expect(init.headers).toMatchObject({ Authorization: "Bearer the-token" });
    }
    expect(auth.endSession).not.toHaveBeenCalled();
  });

  it("is left out when there is none", async () => {
    vi.mocked(auth.currentToken).mockResolvedValue(null);
    const fetchMock = reply(200, {});
    vi.stubGlobal("fetch", fetchMock);
    await apiFetch("/deals");
    expect(fetchMock.mock.calls[0][1].headers).not.toHaveProperty("Authorization");
  });

  it("ends the session when the API refuses it", async () => {
    vi.stubGlobal("fetch", reply(401, { message: "Sign in to continue" }));
    const error = await fail(apiFetch("/deals"));
    expect(error.status).toBe(401);
    expect(error.message).toBe("Your session has ended. Sign in again.");
    expect(auth.endSession).toHaveBeenCalledExactlyOnceWith("the-token");
  });

  it("keeps the session when signing in can't be checked (503)", async () => {
    vi.stubGlobal("fetch", reply(503, {}));
    expect((await fail(apiFetch("/deals"))).status).toBe(503);
    expect(auth.endSession).not.toHaveBeenCalled();
  });
});

describe("request helpers", () => {
  it("get, post, patch and del use the right method and path", async () => {
    const { get, post, patch, del } = await import("./client");
    const fetchMock = reply(200, { ok: true });
    vi.stubGlobal("fetch", fetchMock);
    await get("/a");
    await post("/b");
    await patch("/c", { x: 1 });
    await del("/d");
    const calls = fetchMock.mock.calls.map(([url, init]) => [url, init.method, init.body]);
    expect(calls).toEqual([
      ["/api/a", "GET", undefined],
      ["/api/b", "POST", "{}"],
      ["/api/c", "PATCH", '{"x":1}'],
      ["/api/d", "DELETE", undefined],
    ]);
  });

  it("copes with a reply that is not JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("<html>", { status: 502 })),
    );
    const error = await fail(apiFetch("/x"));
    expect(error.status).toBe(502);
    expect(error.message).toBe("Something went wrong. Try again.");
  });

  it("gives a plain 409 message when the server sends none", async () => {
    vi.stubGlobal("fetch", reply(409, { id: 3, name: "Acme" }));
    const error = await fail(apiFetch("/x"));
    expect(error.message).toBe("That record already exists.");
    expect(error.existing).toEqual({ id: 3, name: "Acme" });
  });

  it("gives a plain message for a 404 or 403 with no body, and for an empty 422", async () => {
    vi.stubGlobal("fetch", reply(404));
    expect((await fail(apiFetch("/x"))).message).toBe("That record was not found.");
    vi.stubGlobal("fetch", reply(403));
    expect((await fail(apiFetch("/x"))).message).toBe("That can't be changed.");
    vi.stubGlobal("fetch", reply(422, { errors: {} }));
    expect((await fail(apiFetch("/x"))).message).toBe("Check the form and try again");
  });
});
