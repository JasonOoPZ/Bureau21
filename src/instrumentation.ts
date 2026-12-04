import type { Instrumentation } from "next";
import { logRequestError } from "@/lib/request-error-log";

/**
 * Every server error Next.js captures (render, route handler, server action,
 * proxy) becomes one JSON line on stderr, which Vercel keeps in its runtime
 * logs. The `digest` matches the "Fault reference" shown by error.tsx and
 * global-error.tsx. No third-party SDK yet: to add Sentry, capture here too.
 */
export const onRequestError: Instrumentation.onRequestError = (error, request, context) => {
  logRequestError(error, request, context);
};
