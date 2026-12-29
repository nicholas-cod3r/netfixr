import type { ApiError } from '@netfixr/shared'

export class HttpError extends Error {
  readonly statusCode: number
  readonly code: ApiError['error']

  constructor(statusCode: number, code: ApiError['error']) {
    super(code)
    this.statusCode = statusCode
    this.code = code
  }
}
