/**
 * Calling App Router handlers directly: import `POST` / `GET` from a route
 * module and pass it a real `Request`.
 */

const BASE_URL = "http://localhost:3000/api/test";

export interface RequestOptions {
  method?: string;
  /** Serialised as JSON. */
  body?: unknown;
  /** Sent verbatim (for malformed-JSON cases). Wins over `body`. */
  rawBody?: string;
  headers?: Record<string, string>;
}

export function buildRequest(options: RequestOptions = {}): Request {
  const method = options.method ?? "POST";
  const hasBody = options.rawBody !== undefined || options.body !== undefined;
  return new Request(BASE_URL, {
    method,
    headers: { "content-type": "application/json", ...options.headers },
    body: hasBody ? (options.rawBody ?? JSON.stringify(options.body)) : undefined,
  });
}

export interface RouteResult<T = Record<string, unknown>> {
  status: number;
  body: T;
}

/** Status plus parsed JSON body (null when the body is not JSON). */
export async function readResponse<T = Record<string, unknown>>(response: Response): Promise<RouteResult<T>> {
  const text = await response.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  return { status: response.status, body: body as T };
}

type Handler = (request: Request) => Promise<Response>;
type NoArgHandler = () => Promise<Response>;

export async function call<T = Record<string, unknown>>(
  handler: Handler | NoArgHandler,
  options: RequestOptions = {}
): Promise<RouteResult<T>> {
  return readResponse<T>(await (handler as Handler)(buildRequest(options)));
}

/**
 * Fires `n` calls at once (all started before any is awaited) and returns
 * their results in order. Use with `statusCounts` to assert how many won.
 */
export function parallel<T>(n: number, fn: (index: number) => Promise<T>): Promise<T[]> {
  return Promise.all(Array.from({ length: n }, (_, index) => fn(index)));
}

export function statusCounts(results: ReadonlyArray<{ status: number }>): Record<number, number> {
  const counts: Record<number, number> = {};
  for (const { status } of results) counts[status] = (counts[status] ?? 0) + 1;
  return counts;
}
