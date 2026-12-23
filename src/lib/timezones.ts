import { getTimeZones, timeZonesNames, type TimeZone } from '@vvo/tzdb'

export type TimezoneOption = {
  value: string
  label: string
  offsetLabel: string
  searchText: string
  isAlias: boolean
}

function normalizeSearchPart(value: string) {
  return value
    .normalize('NFKD')
    .toLocaleLowerCase()
    .replace(/[_/+-]+/g, ' ')
    .replace(/[^\p{L}\p{N}:]+/gu, ' ')
    .trim()
}

function formatOffset(minutes: number) {
  const sign = minutes < 0 ? '−' : '+'
  const absoluteMinutes = Math.abs(minutes)
  const hours = Math.floor(absoluteMinutes / 60)
    .toString()
    .padStart(2, '0')
  const remainingMinutes = (absoluteMinutes % 60).toString().padStart(2, '0')

  return `UTC${sign}${hours}:${remainingMinutes}`
}

function identifierLabel(identifier: string) {
  const part = identifier.split('/').at(-1) ?? identifier
  return part.replaceAll('_', ' ')
}

function optionFromZone(value: string, zone: TimeZone): TimezoneOption {
  const isAlias = value !== zone.name
  const city =
    (isAlias ? identifierLabel(value) : zone.mainCities[0]) ||
    identifierLabel(value)
  const friendlyParts = [city, zone.alternativeName].filter(
    (part, index, parts) => part && parts.indexOf(part) === index,
  )
  const offsetLabel = formatOffset(zone.currentTimeOffsetInMinutes)
  const label = `${friendlyParts.join(' · ')} (${offsetLabel})`
  const searchText = normalizeSearchPart(
    [
      value,
      identifierLabel(value),
      zone.name,
      zone.alternativeName,
      zone.mainCities.join(' '),
      zone.countryName,
      zone.continentName,
      zone.abbreviation,
      zone.currentTimeFormat,
      offsetLabel,
    ].join(' '),
  )

  return {
    value,
    label,
    offsetLabel,
    searchText,
    isAlias,
  }
}

export function buildTimezoneOptions() {
  const zones = getTimeZones({ includeUtc: true })
  const exactZones = new Map(zones.map((zone) => [zone.name, zone]))
  const aliasZones = new Map<string, TimeZone>()
  const optionNames = new Set(timeZonesNames)

  for (const zone of zones) {
    for (const alias of zone.group) {
      optionNames.add(alias)
      if (!aliasZones.has(alias)) {
        aliasZones.set(alias, zone)
      }
    }
  }

  optionNames.add('UTC')
  optionNames.add('Etc/UTC')

  const options = Array.from(optionNames, (name) => {
    const zone = exactZones.get(name) ?? aliasZones.get(name)
    return zone ? optionFromZone(name, zone) : undefined
  }).filter((option): option is TimezoneOption => Boolean(option))

  return options.sort((left, right) => {
    if (left.offsetLabel !== right.offsetLabel) {
      return left.offsetLabel.localeCompare(right.offsetLabel)
    }
    if (left.isAlias !== right.isAlias) {
      return left.isAlias ? 1 : -1
    }
    if (left.label !== right.label) {
      return left.label.localeCompare(right.label)
    }
    return left.value.localeCompare(right.value)
  })
}

export function filterTimezoneOptions(
  options: TimezoneOption[],
  query: string,
) {
  const terms = normalizeSearchPart(query).split(/\s+/).filter(Boolean)

  if (terms.length === 0) {
    return options
  }

  return options.filter((option) =>
    terms.every((term) => option.searchText.includes(term)),
  )
}

export function prioritizeTimezoneOptions(
  options: TimezoneOption[],
  selectedValue?: string,
  detectedValue?: string,
) {
  const priority = (option: TimezoneOption) => {
    if (option.value === selectedValue) return 0
    if (option.value === detectedValue) return 1
    if (option.value === 'UTC') return 2
    if (option.value === 'Etc/UTC') return 3
    return 4
  }

  return [...options].sort((left, right) => {
    const priorityDifference = priority(left) - priority(right)
    if (priorityDifference !== 0) return priorityDifference
    return 0
  })
}

export function detectedTimezone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}
