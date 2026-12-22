import { todayLocal } from "../lib/dates";
import { currentToken, endSession } from "./auth";

export class ApiError extends Error {
  status: number;
  /** Field messages from a 422 */
  errors: Record<string, string>;
  /** The existing record from a 409 */
  existing: { id: number; name: string } | null;

  constructor(
    status: number,
    message: string,
    errors: Record<string, string> = {},
    existing: { id: number; name: string } | null = null,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
    this.existing = existing;
  }
}

interface Options {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
}

/** What the API sends with a refusal. `id` and `name` come only with a 409. */
type ErrorBody = {
  errors?: Record<string, string>;
  message?: string;
  id: number;
  name: string;
} | null;

async function readJson(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function errorFor(status: number, data: ErrorBody): ApiError {
  if (status === 422 && data?.errors) {
    const first = Object.values<string>(data.errors)[0] ?? "Check the form and try again";
    return new ApiError(422, first, data.errors);
  }
  if (status === 409 && data) {
    const message = data.message ?? "That record already exists.";
    return new ApiError(409, message, {}, { id: data.id, name: data.name });
  }
  if (status === 404) return new ApiError(404, data?.message ?? "That record was not found.");
  if (status === 401) return new ApiError(401, "Your session has ended. Sign in again.");
  if (status === 403) return new ApiError(403, data?.message ?? "That can't be changed.");
  return new ApiError(status, "Something went wrong. Try again.");
}

export async function apiFetch<T>(
  path: string,
  { method = "GET", body }: Options = {},
): Promise<T> {
  const token = await currentToken();
  const headers: Record<string, string> = { "X-Client-Date": todayLocal() };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.ok) return (await readJson(res)) as T;

  if (res.status === 401) await endSession(token);
  throw errorFor(res.status, (await readJson(res)) as ErrorBody);
}

export const get = <T>(path: string) => apiFetch<T>(path);
export const post = <T>(path: string, body?: unknown) =>
  apiFetch<T>(path, { method: "POST", body: body ?? {} });
export const patch = <T>(path: string, body: unknown) =>
  apiFetch<T>(path, { method: "PATCH", body });
export const del = (path: string) => apiFetch<null>(path, { method: "DELETE" });
