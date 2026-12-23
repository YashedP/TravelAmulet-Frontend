import type {
  ApiAnswer,
  ApiAnswerEvent,
  ApiChange,
  ApiCite,
  ApiPassage,
  ApiPlace,
  ApiTripSummary,
} from '@/lib/api/travel-types'
import { matchesFor } from '@/lib/travel/format'

import {
  answerLimit,
  changes,
  findPlace,
  getAnswer,
  getPassage,
  getPlace,
  savedTrips,
  type Answer,
  type Citation,
} from './index'

/** The sample answers in the shape the API is asked for. */

const points = (text: string) => [...text].length

function cite({ passage, quote }: Citation): ApiCite {
  const { text } = getPassage(passage)
  const start = points(text.slice(0, text.indexOf(quote)))
  return { passage_id: passage, start, end: start + points(quote), quote }
}

function apiPassage(id: string): ApiPassage {
  const passage = getPassage(id)
  return {
    id,
    source: passage.source,
    article: passage.article,
    section: passage.section,
    url: passage.url,
    revision_id: passage.revision,
    revised_at: passage.revisedAt,
    text: passage.text,
  }
}

export function apiPlace(slug: string): ApiPlace {
  const place = getPlace(slug)
  return {
    id: slug,
    name: place.name,
    kind: place.kind,
    region: place.region,
    country: place.country,
    article_url: place.articleUrl,
    revised_at: place.revisedAt,
    climate: place.climate && {
      at: place.climate.at,
      months: place.climate.months.map((month) => ({
        high_c: month.highC,
        low_c: month.lowC,
        wet_days: month.wetDays,
      })),
    },
    advisory: place.advisory && {
      country: place.advisory.country,
      level: place.advisory.level,
      label: place.advisory.label,
      reason: place.advisory.reason,
      issued_at: place.advisory.updatedAt,
      url: place.advisory.url,
    },
  }
}

export function apiAnswer(answer: Answer): ApiAnswer {
  const places = answer.places.map((entry, index) => ({
    rank: index + 1,
    place: apiPlace(entry.place),
    matches: matchesFor(answer, entry.place).map(cite),
  }))
  const lead = answer.lead.map((segment, index) => ({
    index,
    text: segment.text,
    cite: segment.cite ? cite(segment.cite) : null,
  }))
  const claims = answer.places.flatMap((entry) =>
    [...entry.claims, ...(entry.caution ? [entry.caution] : [])].map(
      (claim) => ({
        place_id: entry.place,
        need_id: claim.need,
        kind:
          claim === entry.caution ? ('caution' as const) : ('support' as const),
        text: claim.text,
        cite: cite(claim.cite),
      }),
    ),
  )
  const cited = [
    ...places.flatMap((entry) => entry.matches),
    ...lead.flatMap((segment) => segment.cite ?? []),
    ...claims.map((claim) => claim.cite),
  ]
  return {
    id: `ans_${answer.id}`,
    question: answer.question,
    mode: 'written',
    reason: null,
    resets_at: null,
    month: answer.month === null ? null : answer.month + 1,
    phrases: answer.phrases.map(({ text, need }) => ({
      text,
      need_id: need ?? null,
    })),
    needs: answer.needs.map(({ id, label, kind }) => ({ id, label, kind })),
    created_at: '2026-12-23T14:00:00Z',
    outcome: 'answered',
    places,
    passages: Object.fromEntries(
      [...new Set(cited.map((item) => item.passage_id))].map((id) => [
        id,
        apiPassage(id),
      ]),
    ),
    lead,
    claims,
    not_checked: answer.notChecked,
  }
}

/** The answer taken apart into the events that carry it, in order. */
export function apiEvents(full: ApiAnswer): ApiAnswerEvent[] {
  const { outcome, places, passages, lead, claims, not_checked, ...head } = full
  return [
    { event: 'answer', data: head },
    { event: 'places', data: { places, passages } },
    ...lead.map((data) => ({ event: 'lead' as const, data })),
    ...claims.map((data) => ({ event: 'claim' as const, data })),
    { event: 'done', data: { outcome, not_checked } },
  ]
}

/** The same question on a day when the limit is reached. */
export function apiSearchOnly(answer: Answer): ApiAnswer {
  const full = apiAnswer(answer)
  const matched = new Set(
    full.places.flatMap((entry) =>
      entry.matches.map((item) => item.passage_id),
    ),
  )
  return {
    ...full,
    id: `${full.id}_search`,
    mode: 'search_only',
    reason: 'daily_limit',
    resets_at: answerLimit.resetsAt,
    phrases: [],
    needs: [],
    passages: Object.fromEntries(
      Object.entries(full.passages).filter(([id]) => matched.has(id)),
    ),
    lead: [],
    claims: [],
    not_checked: null,
  }
}

export function apiChanges(): ApiChange[] {
  return changes.map((change) => {
    const slug = change.article.toLowerCase().replaceAll(' ', '-')
    return {
      id: change.url.split('=').at(-1)!,
      article: change.article,
      place_id: findPlace(slug) ? slug : null,
      section: change.section,
      note: change.note,
      bytes: change.bytes,
      edited_at: change.at,
      url: change.url,
    }
  })
}

export function apiTrips(): ApiTripSummary[] {
  return savedTrips.map((trip) => {
    const answer = getAnswer(trip.answer)!
    return {
      id: trip.id,
      saved_at: trip.savedAt,
      answer_id: `ans_${answer.id}`,
      question: answer.question,
      month: answer.month === null ? null : answer.month + 1,
      places: answer.places.map(({ place: slug }) => {
        const { name, climate } = getPlace(slug)
        return {
          id: slug,
          name,
          high_c:
            answer.month === null
              ? null
              : (climate?.months[answer.month]?.highC ?? null),
        }
      }),
    }
  })
}

/** Every generated block of docs/api-needs.md, by the name of its marker. */
export function docExamples(): Record<string, string> {
  const climbing = apiAnswer(getAnswer('climbing')!)
  const stream = apiEvents(climbing)
    .map(({ event, data }, index) => {
      // the big one is shown whole in the complete answer
      const body =
        event === 'places'
          ? '{"places":[…],"passages":{…}}'
          : JSON.stringify(data)
      return `id: ${index + 1}\nevent: ${event}\ndata: ${body}`
    })
    .join('\n\n')
  const json = (value: unknown) =>
    ['```json', JSON.stringify(value, null, 2), '```'].join('\n')
  return {
    stream: ['```text', stream, '```'].join('\n'),
    answer: json(climbing),
    'search-only': json(apiSearchOnly(getAnswer('aurora')!)),
    changes: json({ items: apiChanges().slice(0, 3), next_cursor: 'opaque' }),
    trips: json({ items: apiTrips(), next_cursor: null }),
  }
}
