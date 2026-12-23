export type ProblemDetails = {
  type: string
  title: string
  status: number
  detail?: string
  code: string
  fields?: Record<string, string>
}

export const problemContentType = 'application/problem+json'

export class ApiProblemError extends Error {
  readonly problem: ProblemDetails
  readonly response?: Response

  constructor(problem: ProblemDetails, response?: Response) {
    super(problem.detail || problem.title)
    this.name = 'ApiProblemError'
    this.problem = problem
    this.response = response
  }

  get status() {
    return this.problem.status
  }

  get code() {
    return this.problem.code
  }

  get fields() {
    return this.problem.fields
  }
}

export function isProblemDetails(value: unknown): value is ProblemDetails {
  if (!value || typeof value !== 'object') {
    return false
  }

  const candidate = value as Partial<ProblemDetails>

  return (
    typeof candidate.type === 'string' &&
    typeof candidate.title === 'string' &&
    typeof candidate.status === 'number' &&
    typeof candidate.code === 'string' &&
    (candidate.detail === undefined || typeof candidate.detail === 'string') &&
    (candidate.fields === undefined || isStringRecord(candidate.fields))
  )
}

export function isApiProblemError(error: unknown): error is ApiProblemError {
  return error instanceof ApiProblemError
}

export function problemMessage(error: unknown) {
  if (isApiProblemError(error)) {
    return error.problem.detail || error.problem.title
  }

  if (error instanceof Error && error.message) {
    return error.message
  }

  return 'Something went wrong. Please try again.'
}

export function problemFieldErrors(error: unknown) {
  if (!isApiProblemError(error)) {
    return undefined
  }

  return error.problem.fields
}

export function hasProblemCode(error: unknown, code: string) {
  return isApiProblemError(error) && error.code === code
}

function isStringRecord(value: unknown): value is Record<string, string> {
  if (!value || typeof value !== 'object') {
    return false
  }

  return Object.values(value).every(
    (fieldValue) => typeof fieldValue === 'string',
  )
}
