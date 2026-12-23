export type QueryValue = string | string[] | undefined

export function firstQueryValue(value: QueryValue) {
  return Array.isArray(value) ? value[0] : value
}
