import type {
  ApiAnswer,
  ApiCite,
  ApiPassage,
  ApiPlace,
  ApiPlacePage,
} from '@/lib/api/travel-types'

import { quoteRange } from './passage'

/** A passage that the visitor's question led to. */
export type FoundPassage = {
  passage: ApiPassage
  /** The words that support the written answer. */
  cites: ApiCite[]
  /** Search's closest sentence, which proves nothing. */
  match?: ApiCite
}

/** What a place page shows of the answer the visitor came from. */
export type Found = {
  /** Those that the answer cites, then those that search matched. */
  passages: FoundPassage[]
  /** The other places of the answer. */
  others: Pick<ApiPlace, 'id' | 'name' | 'region' | 'country' | 'climate'>[]
}

const mostOthers = 4

/**
 * What the answer says about this place. The answer has its own passages, so
 * one that is not among the page's is there too. Without an answer, because it
 * is too old or too slow, the page's own cites are left.
 */
export function foundFor(
  { place, passages: own, cites }: ApiPlacePage,
  answer?: ApiAnswer,
): Found {
  const passages = new Map(own.map((passage) => [passage.id, passage]))
  for (const passage of Object.values(answer?.passages ?? {}))
    passages.set(passage.id, passage)
  const found = new Map<string, FoundPassage>()
  const open = (id: string) => {
    const passage = passages.get(id)
    if (!passage) return undefined
    const entry = found.get(id) ?? { passage, cites: [] }
    found.set(id, entry)
    return entry
  }

  const claimed = (answer?.claims ?? [])
    .filter((claim) => claim.place_id === place.id)
    .map((claim) => claim.cite)
  for (const cite of [...claimed, ...cites]) {
    const passage = passages.get(cite.passage_id)
    // an advisory is cited too, and stands at the top of the page
    if (passage?.source !== 'wikivoyage' || !quoteRange(passage.text, cite))
      continue
    const entry = open(cite.passage_id)!
    if (
      !entry.cites.some(
        ({ start, end }) => start === cite.start && end === cite.end,
      )
    )
      entry.cites.push(cite)
  }

  const here = answer?.places.find((entry) => entry.place.id === place.id)
  for (const match of here?.matches ?? []) {
    const entry = open(match.passage_id)
    if (
      entry?.cites.length === 0 &&
      !entry.match &&
      'quote' in match &&
      quoteRange(entry.passage.text, match)
    )
      entry.match = match
  }
  const all = [...found.values()]
  const clear = all.filter(({ cites: own, match }) => own.length > 0 || match)
  return {
    // A match without a sentence is a weak one, so it stands with the rest of
    // the guide, unless there is nothing better.
    passages: clear.length > 0 ? clear : all.slice(0, 1),
    others: (answer?.places ?? [])
      .filter((entry) => entry.place.id !== place.id)
      .slice(0, mostOthers)
      .map(({ place: { id, name, region, country, climate } }) => ({
        id,
        name,
        region,
        country,
        climate,
      })),
  }
}

/**
 * The guide's passages by chapter, in its order, without those shown already.
 * `Get in > By plane` belongs to `Get in`, and keeps the rest as its heading.
 */
export function chaptersOf(
  passages: readonly ApiPassage[],
  shown: readonly FoundPassage[],
) {
  const hidden = new Set(shown.map(({ passage }) => passage.id))
  const chapters = new Map<string, { passage: ApiPassage; heading: string }[]>()
  for (const passage of passages) {
    if (hidden.has(passage.id)) continue
    const [name = '', ...rest] = passage.section.split(' > ')
    const heading = rest.join(' / ')
    const chapter = chapters.get(name) ?? []
    chapters.set(name, [...chapter, { passage, heading }])
  }
  return [...chapters].map(([name, parts]) => ({ name, parts }))
}
