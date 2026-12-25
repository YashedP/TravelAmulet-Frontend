import type {
  ApiAnswer,
  ApiAnswerEvent,
  ApiChange,
  ApiCite,
  ApiFeaturedPlace,
  ApiLimitReason,
  ApiPassage,
  ApiPlace,
  ApiPlacePage,
  ApiTrip,
  ApiTripSummary,
} from '@/lib/api/travel-types'
import {
  answerLimit,
  changes,
  featuredPlaces,
  findPlace,
  getAnswer,
  getPassage,
  getPlace,
  savedTrips,
  type Answer,
  type Citation,
} from './index'

/** The sample answers in the shape the API sends. */

const points = (text: string) => [...text].length

function cite({ passage, quote }: Citation): ApiCite {
  const { text } = getPassage(passage)
  const start = points(text.slice(0, text.indexOf(quote)))
  return { passage_id: passage, start, end: start + points(quote), quote }
}

/** Up to three passages that a place's claims come from, best first. */
function matchesFor(answer: Answer, place: string): Citation[] {
  const entry = answer.places.find((item) => item.place === place)
  const seen = new Set<string>()
  return (entry?.claims ?? [])
    .map((claim) => claim.cite)
    .filter(({ passage }) => !seen.has(passage) && seen.add(passage))
    .slice(0, 3)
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
      first_year: 2021,
      last_year: 2025,
      source: 'Open-Meteo.com',
      source_url: 'https://open-meteo.com/',
    },
    climate_status: place.climate ? 'ok' : 'unavailable',
    climate_reason: place.climate ? null : 'queued',
    climate_retry_at: null,
    advisory: place.advisory && {
      country: place.advisory.country,
      level: place.advisory.level,
      label: place.advisory.label,
      reason: place.advisory.reason,
      issued_at: `${place.advisory.updatedAt.slice(0, 10)}T00:00:00Z`,
      checked_at: '2026-12-23T12:43:23Z',
      stale: false,
      url: place.advisory.url,
    },
    advisory_status: place.advisory ? 'ok' : 'domestic',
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
    cached: false,
    expires_at: '2026-12-26T14:00:00Z',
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
  if (outcome === 'no_information')
    return [
      { event: 'answer', data: head },
      { event: 'done', data: { outcome, not_checked } },
    ]
  return [
    { event: 'answer', data: head },
    { event: 'places', data: { places, passages } },
    ...lead.map((data) => ({ event: 'lead' as const, data })),
    ...claims.map((data) => ({ event: 'claim' as const, data })),
    { event: 'done', data: { outcome, not_checked } },
  ]
}

/** The same question without the model: passages, and not which words matched. */
export function apiSearchOnly(
  answer: Answer,
  reason: ApiLimitReason = 'daily_limit',
): ApiAnswer {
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
    reason,
    resets_at: reason === 'model_unavailable' ? null : answerLimit.resetsAt,
    phrases: [],
    needs: [],
    // as the live search does, the sentence is not known for every match
    places: full.places.map((entry, at) => ({
      ...entry,
      matches: entry.matches.map((match, index) =>
        at === 1 || (at === 2 && index === 0)
          ? { passage_id: match.passage_id }
          : match,
      ),
    })),
    passages: Object.fromEntries(
      Object.entries(full.passages).filter(([id]) => matched.has(id)),
    ),
    lead: [],
    claims: [],
    not_checked: null,
  }
}

/** Between the sample edits, so that the page shows both kinds. */
export const changesCompleteSince = '2026-12-23T08:20:00Z'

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
      searchable_at:
        change.delay === undefined
          ? null
          : new Date(Date.parse(change.at) + change.delay * 1000)
              .toISOString()
              .replace('.000', ''),
      bot: change.bot ?? null,
    }
  })
}

export function apiTrips(): ApiTripSummary[] {
  return savedTrips.map((trip) => {
    const answer = getAnswer(trip.answer)!
    return {
      id: trip.id,
      name: null,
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

export function apiFeatured(): ApiFeaturedPlace[] {
  return featuredPlaces.flatMap((slug) => {
    const { id, name, climate } = apiPlace(slug)
    return climate ? [{ id, name, climate }] : []
  })
}

/** A place's page, marked for the answer the visitor came from. */
export function apiPlacePage(slug: string, from?: Answer): ApiPlacePage {
  const { passages } = getPlace(slug)
  const place = apiPlace(slug)
  const full = from && apiAnswer(from)
  return {
    place,
    breadcrumb: [
      { id: null, name: 'World' },
      ...(place.country && place.country !== place.name
        ? [{ id: null, name: place.country }]
        : []),
      { id: slug, name: place.name },
    ],
    passages: passages.map(apiPassage),
    cites: (full?.claims ?? [])
      .map((claim) => claim.cite)
      .filter((cite) => passages.includes(cite.passage_id)),
    question: full?.question ?? null,
    inside: [],
  }
}

export function apiTrip(id: string): ApiTrip | undefined {
  const trip = savedTrips.find((item) => item.id === id)
  const answer = getAnswer(trip?.answer)
  return (
    trip &&
    answer && {
      id,
      name: null,
      saved_at: trip.savedAt,
      // a trip does not expire
      answer: { ...apiAnswer(answer), expires_at: undefined },
    }
  )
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
  const page = apiPlacePage('ton-sai', getAnswer('climbing'))
  const json = (value: unknown) =>
    ['```json', JSON.stringify(value, null, 2), '```'].join('\n')
  return {
    stream: ['```text', stream, '```'].join('\n'),
    answer: json(climbing),
    'search-only': json(apiSearchOnly(getAnswer('aurora')!)),
    place: json({ ...page, passages: page.passages.slice(0, 2) }),
    changes: json({
      items: apiChanges().slice(0, 3),
      next_cursor: 'opaque',
      complete_since: changesCompleteSince,
    }),
    trips: json({ items: apiTrips(), next_cursor: null }),
  }
}
