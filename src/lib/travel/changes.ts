import type { ApiChange } from '@/lib/api/travel-types'

/** InternetArchiveBot looks for dead links, and names itself in its notes. */
const checksLinks = ({ note }: ApiChange) => /\bIABot\b/.test(note ?? '')

/**
 * Whether a bot made the edit. Null means that nobody knows, so it is not
 * folded. An API that does not send the field is judged by the note.
 */
export function isBot(change: ApiChange) {
  return change.bot === undefined ? checksLinks(change) : change.bot === true
}

/** What a folded row holds. What another bot does is not known. */
export function botEdits(items: readonly ApiChange[]) {
  const one = items.length === 1
  const edits = one ? '1 edit' : `${items.length} edits`
  if (items.every(checksLinks)) return `${edits} by a link-checking bot`
  return `${edits} by ${one ? 'a bot' : 'bots'}`
}

/** Seconds from the edit until search knew it, or null when that is not known. */
export function searchDelay({ edited_at, searchable_at }: ApiChange) {
  if (!searchable_at) return null
  const seconds = (Date.parse(searchable_at) - Date.parse(edited_at)) / 1000
  // an edit's time has whole seconds, so nothing below one is known
  return Number.isFinite(seconds) ? Math.max(1, Math.round(seconds)) : null
}

/** From here on a delay is told in minutes. */
const inMinutes = 120

/** `7 s`, `3 min`, `2 h`: as exact as it is useful. */
export function formatDelay(seconds: number) {
  if (seconds < inMinutes) return `${seconds}\u00a0s`
  const minutes = Math.round(seconds / 60)
  return minutes < inMinutes
    ? `${minutes}\u00a0min`
    : `${Math.round(minutes / 60)}\u00a0h`
}

/** Whether "in seconds" is true of this edit. An unknown delay is not. */
export function isFast(change: ApiChange) {
  const delay = searchDelay(change)
  return delay !== null && delay < inMinutes
}

/**
 * The newest changes, down to so many edits by people. The bot's in between
 * are folded into one row, so they do not count.
 */
export function firstChanges(items: readonly ApiChange[], people: number) {
  let left = people
  const end = items.findIndex((change) => !isBot(change) && left-- === 0)
  return end === -1 ? items : items.slice(0, end)
}

const newsFor = 6 * 60 * 60 * 1000

/** The newest change, when it is a few hours old at most. An older one proves little. */
export function newestOf(items: readonly ApiChange[], now = Date.now()) {
  const newest = items[0]
  return newest && now - Date.parse(newest.edited_at) < newsFor
    ? newest
    : undefined
}
