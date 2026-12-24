import { createPublicErrorResponse } from "../../shared/errors/catalog.js";
import { asAppError } from "./appError.js";
import type { RequestContext } from "./context.js";
import { logAppError } from "./logger.js";

export interface ApiResponseLike {
  setHeader(name: string, value: string): unknown;
  status(code: number): { json(body: unknown): unknown };
}

export function sendApiError(
  res: ApiResponseLike,
  context: RequestContext,
  error: unknown,
  data: Record<string, unknown> = {},
): void {
  const appError = asAppError(error);
  logAppError(context, appError, data);
  res.setHeader("X-Correlation-Id", context.correlationId);
  res
    .status(appError.httpStatus)
    .json(createPublicErrorResponse(appError.code, context.correlationId));
}
