/**
 * Structured server error log line for `onRequestError` (src/instrumentation.ts).
 *
 * Deliberately excludes request headers (cookies, auth), query strings (reset
 * tokens, callback URLs) and stack traces. Messages are truncated because
 * driver errors can echo query values. To add Sentry or similar later, call
 * its capture function next to `logRequestError` in instrumentation.ts.
 */

export const MAX_MESSAGE_LENGTH = 500;

export interface RequestErrorLog {
  level: "error";
  event: "request_error";
  route: string | null;
  path: string | null;
  method: string | null;
  routeType: string | null;
  digest: string | null;
  name: string;
  message: string;
  commit: string;
}

interface RequestInfo {
  path?: string;
  method?: string;
}

interface ContextInfo {
  routePath?: string;
  routeType?: string;
}

function stripQuery(path: string | undefined): string | null {
  if (!path) return null;
  const cut = path.search(/[?#]/);
  return cut === -1 ? path : path.slice(0, cut);
}

function truncate(text: string): string {
  return text.length > MAX_MESSAGE_LENGTH ? `${text.slice(0, MAX_MESSAGE_LENGTH)}…` : text;
}

export function buildRequestErrorLog(
  error: unknown,
  request: RequestInfo | undefined,
  context: ContextInfo | undefined,
  commit: string = process.env.VERCEL_GIT_COMMIT_SHA ?? "dev"
): RequestErrorLog {
  const isError = error instanceof Error;
  const digest =
    typeof error === "object" && error !== null && "digest" in error
      ? String((error as { digest: unknown }).digest)
      : null;

  return {
    level: "error",
    event: "request_error",
    route: context?.routePath ?? null,
    path: stripQuery(request?.path),
    method: request?.method ?? null,
    routeType: context?.routeType ?? null,
    digest,
    name: isError ? error.name : typeof error,
    message: truncate(isError ? error.message : String(error)),
    commit,
  };
}

export function logRequestError(
  error: unknown,
  request: RequestInfo | undefined,
  context: ContextInfo | undefined
): void {
  console.error(JSON.stringify(buildRequestErrorLog(error, request, context)));
}
