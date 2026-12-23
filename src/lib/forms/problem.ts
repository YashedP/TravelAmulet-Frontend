import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'

import { isApiProblemError, problemMessage } from '@/lib/api/problem'

type FieldMap<TValues extends FieldValues> = Partial<
  Record<string, Path<TValues>>
>

type ApplyProblemFieldErrorsOptions<TValues extends FieldValues> = {
  fieldMap?: FieldMap<TValues>
}

export function applyProblemFieldErrors<TValues extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<TValues>,
  options: ApplyProblemFieldErrorsOptions<TValues> = {},
) {
  if (!isApiProblemError(error) || !error.fields) {
    return false
  }

  for (const [field, message] of Object.entries(error.fields)) {
    const mappedField = options.fieldMap?.[field] ?? (field as Path<TValues>)

    setError(mappedField, {
      type: error.code,
      message,
    })
  }

  return true
}

export function formActionErrorMessage(error: unknown) {
  return problemMessage(error)
}
