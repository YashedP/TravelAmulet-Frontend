import type { ApiCite } from '@/lib/api/travel-types'

export type PassagePiece = { text: string; marked: boolean }
export type PassageLine = {
  kind: 'text' | 'item' | 'heading'
  pieces: PassagePiece[]
}

/**
 * Where a cite's words stand, in JavaScript's own units. The API counts code
 * points. Words that are not at their offsets are never marked: null.
 */
export function quoteRange(text: string, { start, end, quote }: ApiCite) {
  const points = [...text]
  if (!quote || points.slice(start, end).join('') !== quote) return null
  const from = points.slice(0, start).join('').length
  return { from, to: from + quote.length }
}

/**
 * A passage cut into lines, and each line around its marked words. Passages
 * are plain text; a line that starts with "- " is a list item in the guide,
 * and a short one that ends with a colon was a small heading.
 */
export function passageLines(
  text: string,
  cites: readonly ApiCite[] = [],
): PassageLine[] {
  const ranges = cites
    .flatMap((cite) => quoteRange(text, cite) ?? [])
    .sort((a, b) => a.from - b.from)
  const lines: PassageLine[] = []
  let at = 0
  for (const line of text.split('\n')) {
    const begin = at
    const end = begin + line.length
    at = end + 1
    if (!line.trim()) continue
    const item = line.startsWith('- ')
    const pieces: PassagePiece[] = []
    let from = item ? begin + 2 : begin
    const add = (to: number, marked: boolean) => {
      if (to > from) pieces.push({ text: text.slice(from, to), marked })
      from = Math.max(from, to)
    }
    for (const range of ranges) {
      if (range.to <= from || range.from >= end) continue
      add(range.from, false)
      add(Math.min(range.to, end), true)
    }
    add(end, false)
    const heading = !item && line.length <= 60 && line.endsWith(':')
    lines.push({ kind: item ? 'item' : heading ? 'heading' : 'text', pieces })
  }
  return lines
}

/** Longer than this a passage is folded; about seven lines of a column. */
export function isLong(text: string) {
  return text.length + (text.split('\n').length - 1) * 60 > 520
}
