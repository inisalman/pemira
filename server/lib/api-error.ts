/**
 * Zero-dependency API error class shared between Nitro routes and standalone
 * ops scripts (such as database/create-admin.ts compiled without Nuxt globals).
 */

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'NOT_ELIGIBLE'
  | 'OPTION_INVALID'
  | 'RATE_LIMITED'
  | 'STATE_INVALID'
  | 'VERSION_STALE'
  | 'SERVICE_UNAVAILABLE'

const STATUS_BY_CODE: Record<ApiErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  NOT_ELIGIBLE: 403,
  OPTION_INVALID: 422,
  RATE_LIMITED: 429,
  STATE_INVALID: 409,
  VERSION_STALE: 409,
  SERVICE_UNAVAILABLE: 503,
}

export class ApiError extends Error {
  readonly code: ApiErrorCode
  readonly statusCode: number

  constructor(code: ApiErrorCode, message: string) {
    super(message)
    this.code = code
    this.statusCode = STATUS_BY_CODE[code]
  }
}

export function apiError(code: ApiErrorCode, message: string): never {
  throw new ApiError(code, message)
}
