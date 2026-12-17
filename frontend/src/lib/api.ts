import { useSyncExternalStore } from "react";

export type ApiErrorKind = "fields" | "missing" | "connection" | "server";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly fields: Record<string, string>;

  constructor(kind: ApiErrorKind, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.fields = fields;
  }
}

export const CONNECTION_MESSAGE = "Can't reach Accountable. Check that it's still running.";

let connectionLost = false;
const listeners = new Set<() => void>();
const reconnectListeners = new Set<() => void>();

function setConnectionLost(lost: boolean) {
  if (lost === connectionLost) return;
  connectionLost = lost;
  listeners.forEach((listener) => listener());
  if (!lost) reconnectListeners.forEach((listener) => listener());
}

/** Runs each time the connection comes back, whichever reply showed it. */
export function onReconnect(listener: () => void) {
  reconnectListeners.add(listener);
  return () => {
    reconnectListeners.delete(listener);
  };
}

export function isConnectionLost() {
  return connectionLost;
}

export function useConnectionLost() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => connectionLost,
  );
}

type Options = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
};

type ErrorBody = { detail?: string; fields?: Record<string, string> };

async function readJson(reply: Response): Promise<unknown> {
  try {
    return await reply.json();
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function asFields(value: unknown): Record<string, string> | undefined {
  return isRecord(value) && Object.values(value).every((item) => typeof item === "string")
    ? (value as Record<string, string>)
    : undefined;
}

/** The parts of an error reply the page can use, whatever the body turned out to be. */
function errorBody(value: unknown): ErrorBody {
  if (!isRecord(value)) return {};
  return {
    detail: typeof value.detail === "string" ? value.detail : undefined,
    fields: asFields(value.fields),
  };
}

async function send(
  path: string,
  { method, body, signal }: { method: NonNullable<Options["method"]>; body: unknown; signal: AbortSignal | undefined },
): Promise<Response> {
  try {
    return await fetch(`/api${path}`, {
      method,
      signal,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    setConnectionLost(true);
    throw new ApiError("connection", CONNECTION_MESSAGE);
  }
}

function errorFor(status: number, data: ErrorBody): ApiError {
  if (status === 404) return new ApiError("missing", data.detail ?? "That record no longer exists.");
  if (status === 422) return new ApiError("fields", data.detail ?? "Check the form.", data.fields ?? {});
  return new ApiError("server", data.detail ?? "Something went wrong.");
}

export async function api<T>(path: string, { method = "GET", body, signal }: Options = {}): Promise<T> {
  const reply = await send(path, { method, body, signal });

  // The backend answers every error in JSON. A non-JSON 5xx comes from the dev
  // server, which is still up but can't reach the backend behind it.
  const isJson = reply.headers.get("content-type")?.includes("application/json") ?? false;
  if (reply.status >= 500 && !isJson) {
    setConnectionLost(true);
    throw new ApiError("connection", CONNECTION_MESSAGE);
  }
  setConnectionLost(false);

  if (reply.ok) {
    return (reply.status === 204 ? undefined : await reply.json()) as T;
  }

  throw errorFor(reply.status, errorBody(await readJson(reply)));
}
