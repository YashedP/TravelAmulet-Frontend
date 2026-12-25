import type {
  ApiAnswer,
  ApiCite,
  ApiMatch,
  ApiPassage,
} from '@/lib/api/travel-types'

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
 * The first match whose closest sentence is known and really stands in its
 * passage, with that passage. Search often knows only the passage.
 */
export function matchedSentence(
  matches: readonly ApiMatch[],
  passages: ApiAnswer['passages'],
) {
  for (const match of matches) {
    const passage = passages[match.passage_id]
    if (passage && 'quote' in match && quoteRange(passage.text, match))
      // the guide's list items start with "- "
      return { cite: match, passage, words: match.quote.replace(/^- /, '') }
  }
  return undefined
}

/** `This article is about the city`: about the guide's text, not the place. */
const aboutTheArticle = /\bthis (article|page|guide)\b/i

/**
 * The guide's first real paragraph about a place: the first one of its
 * introduction that starts with the place's name, else the first one.
 */
export function introduction(
  name: string,
  passages: readonly Pick<ApiPassage, 'section' | 'text'>[],
) {
  const paragraphs = passages
    .filter(({ section }) => section === passages[0]?.section)
    .flatMap(({ text }) => text.split('\n'))
    .map((line) => line.trim())
    .filter((line) => line && !aboutTheArticle.test(line))
  return (
    paragraphs.find((line) => line.replace(/^The /, '').startsWith(name)) ??
    paragraphs[0]
  )
}

/** Initials can end a sentence too, when the next one starts: `in the U.S. The`. */
const initials = /(?:^|[\s(])(?:[A-Z]\.){2,}\s*$/
const opener = /^(?:The|It|Its|This|These|There|In)\s/

/** A full stop after one of these ends a short form, not a sentence. */
const shortForm =
  /(?:^|[\s(])(?:Sts?|Mt|Dr|Mr|Mrs|Ft|vs|ca?|approx|e\.g|i\.e|[A-Z]|(?:[A-Z]\.)+[A-Z])\.\s*$/

/** The first sentence of a paragraph. A very long one is cut at a word. */
export function firstSentence(text: string) {
  if (typeof Intl.Segmenter !== 'function') return shorten(text, 200)
  let sentence = ''
  let open = false
  for (const { segment } of new Intl.Segmenter('en', {
    granularity: 'sentence',
  }).segment(text)) {
    if (
      sentence &&
      (!open || (initials.test(sentence) && opener.test(segment)))
    )
      break
    sentence += segment
    open = shortForm.test(sentence)
  }
  return shorten(sentence.trim(), 280)
}

/** Whole words, up to a length. */
export function shorten(text: string, length: number) {
  if (text.length <= length) return text
  const cut = text.slice(0, length)
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,;:.(]+$/, '')}…`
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

/** How a passage starts, as one paragraph, for a line or two of it. */
export function opening(text: string) {
  const words = passageLines(text)
    .map(({ pieces }) => pieces.map((piece) => piece.text).join(''))
    .join(' ')
  return shorten(words, 260)
}

/** Longer than this a passage is folded; about seven lines of a column. */
export function isLong(text: string) {
  return text.length + (text.split('\n').length - 1) * 60 > 520
}

/**
 * How long the marker takes, in milliseconds. It crosses the words as a hand
 * would: longer for more of them.
 */
export function drawTime(words: string) {
  return Math.min(700, Math.max(280, words.length * 12))
}
