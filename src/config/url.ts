export function normalizeRequiredUrl(value: string, envName: string) {
  return normalizeUrl(value, envName, { allowEmpty: false })
}

export function normalizeOptionalUrl(
  value: string | undefined,
  envName: string,
) {
  return normalizeUrl(value ?? '', envName, { allowEmpty: true })
}

function normalizeUrl(
  value: string,
  envName: string,
  options: { allowEmpty: boolean },
) {
  const trimmed = value.trim()

  if (!trimmed) {
    if (options.allowEmpty) {
      return ''
    }

    throw new Error(`${envName} is required`)
  }

  const url = new URL(trimmed)

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`${envName} must use http or https`)
  }

  return trimmed.replace(/\/+$/, '')
}
