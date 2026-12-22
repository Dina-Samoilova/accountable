import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";
import { act, renderHook, waitFor } from "@testing-library/react";

type Listener = (event: string, session: { access_token: string } | null) => void;

const createClient = vi.hoisted(() => vi.fn());
vi.mock("@supabase/supabase-js", async (original) => ({
  ...(await original<typeof import("@supabase/supabase-js")>()),
  createClient,
}));

const CONFIG = { supabase_url: "https://p.supabase.test", supabase_publishable_key: "public" };
const GOOD = { access_token: "token-1" };

/** Behaves like supabase-js: says at once whether there is a session, then says when it changes. */
function fakeSupabase(kept: { access_token: string } | null = null) {
  let session = kept;
  let listener: Listener = () => {};
  const auth = {
    onAuthStateChange: vi.fn((l: Listener) => {
      listener = l;
      l("INITIAL_SESSION", session);
    }),
    getSession: vi.fn(async (): Promise<{ data: { session: typeof session }; error: unknown }> => ({
      data: { session },
      error: null,
    })),
    signInWithPassword: vi.fn(async (): Promise<{ error: unknown }> => {
      session = GOOD;
      listener("SIGNED_IN", session);
      return { error: null };
    }),
    signOut: vi.fn(async () => {
      session = null;
      listener("SIGNED_OUT", null);
      return { error: null };
    }),
  };
  createClient.mockReturnValue({ auth });
  return {
    auth,
    lose: () => {
      session = null;
      listener("SIGNED_OUT", null);
    },
  };
}

/** The session lives in the module, so every test loads a new one. */
async function load() {
  vi.resetModules();
  const auth = await import("./auth");
  const { result } = renderHook(() => auth.useSession());
  return { ...auth, session: result };
}

beforeEach(() => {
  createClient.mockReset();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(CONFIG))),
  );
});

// Test files share modules, so the next file must not get the last session made here
afterAll(() => vi.resetModules());

describe("starting", () => {
  it("is loading until it knows, then signed out with nothing kept", async () => {
    fakeSupabase();
    const { startSession, session } = await load();
    expect(session.current.status).toBe("loading");
    void startSession();
    await waitFor(() => expect(session.current).toEqual({ status: "signed-out", hasEnded: false }));
    expect(createClient.mock.calls[0].slice(0, 2)).toEqual(["https://p.supabase.test", "public"]);
  });

  it("is signed in with a session from an earlier visit", async () => {
    fakeSupabase(GOOD);
    const { startSession, session, currentToken } = await load();
    void startSession();
    await waitFor(() => expect(session.current.status).toBe("signed-in"));
    expect(await currentToken()).toBe("token-1");
  });

  describe("when the settings don't load", () => {
    beforeEach(() => void vi.useFakeTimers());
    afterEach(() => void vi.useRealTimers());

    const down = () => new Response("", { status: 502 });

    it("tries again, so one dropped request doesn't look like being signed out", async () => {
      fakeSupabase(GOOD);
      vi.mocked(fetch)
        .mockResolvedValueOnce(down())
        .mockRejectedValueOnce(new TypeError("Offline"));
      const { startSession, session } = await load();
      const started = act(() => startSession());
      await vi.advanceTimersByTimeAsync(2000);
      await started;
      expect(session.current.status).toBe("signed-in");
    });

    it("is signed out in the end, and signing in tries once more", async () => {
      fakeSupabase();
      vi.mocked(fetch).mockImplementation(async () => down());
      const { startSession, session, signIn } = await load();
      const started = act(() => startSession());
      await vi.advanceTimersByTimeAsync(2000);
      await started;
      expect(session.current).toEqual({ status: "signed-out", hasEnded: false });

      vi.mocked(fetch).mockImplementation(async () => new Response(JSON.stringify(CONFIG)));
      await act(async () => {
        expect(await signIn("jane@acme.com", "right")).toBe("signed-in");
      });
      expect(session.current.status).toBe("signed-in");
    });
  });
});

describe("signIn", () => {
  it.each([
    ["refused", new AuthApiError("Invalid login credentials", 400, "invalid_credentials")],
    ["unreachable", new AuthRetryableFetchError("Failed to fetch", 0)],
    ["unreachable", new AuthApiError("Too many requests", 429, "over_request_rate_limit")],
  ])("is %s after %s", async (result, error) => {
    const { auth } = fakeSupabase();
    auth.signInWithPassword.mockResolvedValue({ error });
    const { signIn } = await load();
    expect(await signIn("jane@acme.com", "x")).toBe(result);
  });

  it("is unreachable with no connection to the app itself", async () => {
    vi.mocked(fetch).mockRejectedValue(new TypeError("Failed to fetch"));
    const { signIn } = await load();
    expect(await signIn("jane@acme.com", "x")).toBe("unreachable");
  });
});

describe("the end of a session", () => {
  async function signedIn() {
    const supabase = fakeSupabase(GOOD);
    const loaded = await load();
    void loaded.startSession();
    await waitFor(() => expect(loaded.session.current.status).toBe("signed-in"));
    return { ...loaded, supabase };
  }

  it("signing out ends only this browser's session, with no message", async () => {
    const { signOut, session, supabase } = await signedIn();
    await signOut();
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    await waitFor(() => expect(session.current).toEqual({ status: "signed-out", hasEnded: false }));
  });

  it("a refused token ends it, and says so", async () => {
    const { endSession, session } = await signedIn();
    await endSession("token-1");
    await waitFor(() => expect(session.current).toEqual({ status: "signed-out", hasEnded: true }));
  });

  it("a late refusal of an older token is ignored", async () => {
    const { endSession, session } = await signedIn();
    await endSession("token-0");
    expect(session.current.status).toBe("signed-in");
  });

  it("a session that can't be renewed has ended, until the next sign-in", async () => {
    const { signIn, session, supabase } = await signedIn();
    supabase.lose();
    await waitFor(() => expect(session.current.hasEnded).toBe(true));
    await signIn("jane@acme.com", "right");
    await waitFor(() => expect(session.current).toEqual({ status: "signed-in", hasEnded: false }));
  });
});

describe("currentToken", () => {
  it("is null before the session starts and when signed out", async () => {
    fakeSupabase();
    const { currentToken, startSession, signOut, endSession } = await load();
    expect(await currentToken()).toBeNull();
    await signOut();
    await endSession("token-1");
    expect(createClient).not.toHaveBeenCalled();
    void startSession();
    expect(await currentToken()).toBeNull();
  });

  it("fails when offline, instead of looking signed out", async () => {
    const { auth } = fakeSupabase(GOOD);
    const { currentToken, startSession, session } = await load();
    void startSession();
    await waitFor(() => expect(session.current.status).toBe("signed-in"));
    auth.getSession.mockResolvedValue({
      data: { session: null },
      error: new AuthRetryableFetchError("Failed to fetch", 0),
    });
    await expect(currentToken()).rejects.toThrow("Failed to fetch");
    expect(session.current.status).toBe("signed-in");
  });
});
