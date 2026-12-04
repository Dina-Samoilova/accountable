import { todayLocal } from "../lib/dates";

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

async function readJson(res: Response): Promise<any> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function apiFetch<T>(path: string, { method = "GET", body }: Options = {}): Promise<T> {
  const headers: Record<string, string> = { "X-Client-Date": todayLocal() };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.ok) return (await readJson(res)) as T;

  const data = await readJson(res);
  if (res.status === 422 && data?.errors) {
    const first = Object.values<string>(data.errors)[0] ?? "Check the form and try again";
    throw new ApiError(422, first, data.errors);
  }
  if (res.status === 409 && data) {
    throw new ApiError(409, data.message ?? "That record already exists.", {}, { id: data.id, name: data.name });
  }
  if (res.status === 404) throw new ApiError(404, data?.message ?? "That record was not found.");
  if (res.status === 403) throw new ApiError(403, data?.message ?? "That can't be changed.");
  throw new ApiError(res.status, "Something went wrong. Try again.");
}

export const get = <T>(path: string) => apiFetch<T>(path);
export const post = <T>(path: string, body?: unknown) => apiFetch<T>(path, { method: "POST", body: body ?? {} });
export const patch = <T>(path: string, body: unknown) => apiFetch<T>(path, { method: "PATCH", body });
export const del = (path: string) => apiFetch<null>(path, { method: "DELETE" });
