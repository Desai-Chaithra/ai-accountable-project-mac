/** The one place requests are made, and the one place errors are shaped. */

export type ApiErrorBody = {
  code: string;
  message: string;
  fields: Record<string, string>;
  details: Record<string, unknown> | null;
};

export class ApiError extends Error {
  code: string;
  fields: Record<string, string>;
  details: Record<string, unknown> | null;
  status: number;

  constructor(status: number, body: ApiErrorBody) {
    super(body.message);
    this.name = "ApiError";
    this.status = status;
    this.code = body.code;
    this.fields = body.fields ?? {};
    this.details = body.details ?? null;
  }
}

type Params = Record<string, string | number | boolean | null | undefined>;

function withQuery(path: string, params?: Params): string {
  if (!params) return path;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `${path}?${text}` : path;
}

async function request<T>(
  method: string,
  path: string,
  options: { params?: Params; body?: unknown } = {},
): Promise<T> {
  const response = await fetch(withQuery(`/api${path}`, options.params), {
    method,
    headers: options.body === undefined ? undefined : { "Content-Type": "application/json" },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const body: ApiErrorBody = data?.error ?? {
      code: "network_error",
      message: "Something went wrong. Try again.",
      fields: {},
      details: null,
    };
    throw new ApiError(response.status, body);
  }

  return data as T;
}

export const api = {
  get: <T>(path: string, params?: Params) => request<T>("GET", path, { params }),
  post: <T>(path: string, body: unknown) => request<T>("POST", path, { body }),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, { body }),
  delete: <T>(path: string) => request<T>("DELETE", path),
};
