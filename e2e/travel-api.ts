/**
 * The product's API for browser tests, with real streams. A question chooses
 * its reply, so tests share no state. Trips are mocked in each test's page.
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { setTimeout as sleep } from 'node:timers/promises'

import {
  allAnswers,
  findPlace,
  getAnswer,
  type AnswerId,
} from '../src/fixtures/travel'
import {
  apiAnswer,
  apiChanges,
  changesCompleteSince,
  apiEvents,
  apiFeatured,
  apiPlacePage,
  apiSearchOnly,
} from '../src/fixtures/travel/api-example'
import liveSearch from '../src/fixtures/travel/live-search.json'
import { applyAnswerEvent, type AnswerView } from '../src/lib/api/travel'
import type {
  ApiAnswer,
  ApiAnswerEnd,
  ApiAnswerEvent,
  ApiChange,
  ApiExampleAnswer,
  ApiPlace,
} from '../src/lib/api/travel-types'

const sample = (id: AnswerId) => getAnswer(id)!
const named = (answer: ApiAnswer, question: string, id: string) => ({
  ...answer,
  id,
  question,
})

/** A real question of 300 letters, as somebody asked it. */
export const longQuestion =
  'My partner and I are vegetarian and want about ten days in late October in southern Europe, still warm enough to swim, getting around by train and bus without renting a car, with old towns and good museums for rainy days, not too crowded, with easy day hikes, and ideally a direct train from a large airport'

/** What the API says about weather it does not have, by the name of the state. */
const missing: Record<string, Partial<ApiPlace>> = {
  queued: { climate_reason: 'queued' },
  // far away, so that it is never over
  limit: {
    climate_reason: 'daily_limit',
    climate_retry_at: '2099-01-01T00:00:00Z',
  },
  failed: { climate_reason: 'failed' },
  // kept from a day whose limit is over
  over: {
    climate_reason: 'daily_limit',
    climate_retry_at: '2026-12-24T00:00:00Z',
  },
}
/** Without a name, as the API replied before it gave a reason. */
const withoutWeather = (place: ApiPlace, state?: string): ApiPlace => ({
  ...place,
  climate: null,
  climate_status: 'unavailable',
  climate_reason: undefined,
  climate_retry_at: undefined,
  ...(state && { climate_retry_at: null, ...missing[state] }),
})
const partlyWithout = (
  answer: ApiAnswer,
  without: (at: number) => boolean,
  state?: string,
): ApiAnswer => ({
  ...answer,
  places: answer.places.map((entry, at) =>
    without(at)
      ? { ...entry, place: withoutWeather(entry.place, state) }
      : entry,
  ),
})
/** `some weather limit`, `no weather limit` and `written limit`, and so on. */
const weatherScenarios = Object.fromEntries(
  Object.keys(missing).flatMap((state) => {
    const search = apiSearchOnly(sample('climbing'), 'model_unavailable')
    const some = (at: number) => at === 1 || at === 3
    return [
      ['some weather', 'ans_some', partlyWithout(search, some, state)] as const,
      [
        'no weather',
        'ans_no',
        partlyWithout(search, () => true, state),
      ] as const,
      [
        'written',
        'ans_written',
        partlyWithout(apiAnswer(sample('climbing')), some, state),
      ] as const,
    ].map(([words, id, answer]) => [
      `${words} ${state}`,
      () => apiEvents(named(answer, `${words} ${state}`, `${id}_${state}`)),
    ])
  }),
)

type Step = ApiAnswerEvent | 'break' | 'hold'

/** No places, and the API's sentence for it. */
const declined = (question: string, more: Partial<ApiAnswer>) => () =>
  apiEvents({
    ...apiSearchOnly(sample('aurora'), 'model_unavailable'),
    id: 'ans_declined',
    question,
    outcome: 'no_information',
    places: [],
    passages: {},
    ...more,
  })

const tooSlow = (): Step => ({
  event: 'error',
  data: {
    code: 'search_timeout',
    title: 'Search took too long',
    status: 503,
    counted: false,
  },
})

/**
 * A model that shows what search found and then chooses. A place that is not
 * in the climbing answer comes from another one, as search's own does.
 */
function chosen(
  id: string,
  found: string[],
  choice = ['ton-sai', 'rai-leh', 'tenerife', 'waterval-boven', 'hampi'],
) {
  const all = allAnswers.map(apiAnswer)
  const full = { ...apiAnswer(sample('climbing')), id }
  const kept = choice.map((slug, at) => ({
    ...full.places.find(({ place }) => place.id === slug)!,
    rank: at + 1,
  }))
  const events = apiEvents({
    ...full,
    places: kept,
    claims: choice.flatMap((slug) =>
      full.claims.filter((claim) => claim.place_id === slug),
    ),
  })
  const places = found.map((slug, at) => ({
    ...[full, ...all]
      .flatMap((answer) => answer.places)
      .find(({ place }) => place.id === slug)!,
    rank: at + 1,
  }))
  const cited = new Set(
    places.flatMap(({ matches }) => matches.map((match) => match.passage_id)),
  )
  const candidates: ApiAnswerEvent = {
    event: 'candidates',
    data: {
      places,
      passages: Object.fromEntries(
        all
          .flatMap(({ passages }) => Object.entries(passages))
          .filter(([key]) => cited.has(key)),
      ),
    },
  }
  return [events[0]!, candidates, ...events.slice(1)]
}
const searchOrder = [
  'hampi',
  'ton-sai',
  'tenerife',
  'rai-leh',
  'waterval-boven',
]
const failed: ApiAnswerEvent = {
  event: 'mode',
  data: { mode: 'search_only', reason: 'model_unavailable', resets_at: null },
}
const ending = (more: Partial<ApiAnswerEnd>): ApiAnswerEvent => ({
  event: 'done',
  data: { outcome: 'answered', not_checked: null, ...more },
})

/** Questions that end in a state of their own, by their exact words. */
const scenarios: Record<string, () => Step[]> = {
  ...weatherScenarios,
  // a real reply of 23 December 2026, with climate missing everywhere
  'live search': () => liveSearch as unknown as ApiAnswerEvent[],
  'model away': () =>
    apiEvents(
      named(
        apiSearchOnly(sample('climbing'), 'model_unavailable'),
        'model away',
        'ans_away',
      ),
    ),
  'daily limit': () =>
    apiEvents(
      named(apiSearchOnly(sample('aurora')), 'daily limit', 'ans_limit'),
    ),
  'visitor limit': () =>
    apiEvents(
      named(
        apiSearchOnly(sample('aurora'), 'visitor_limit'),
        'visitor limit',
        'ans_visitor',
      ),
    ),
  'nothing found': () =>
    apiEvents({
      ...apiSearchOnly(sample('aurora'), 'model_unavailable'),
      id: 'ans_nothing',
      question: 'nothing found',
      outcome: 'no_information',
    }),
  // the sentences that the API sends, without a model
  'free table tonight': declined('free table tonight', {
    not_checked:
      'This needs information from today, such as prices, free places, or waiting times. A travel guide does not have it.',
    decline_reason: 'live_information',
  }),
  'Surfing in Portgual': declined('Surfing in Portgual', {
    not_checked:
      'We could not match a place name in your question. Check the spelling.',
    decline_reason: 'unknown_place',
    suggested_question: 'Surfing in Portugal',
  }),
  'somewhere nice': declined('somewhere nice', {
    not_checked:
      'That fits almost anywhere. Add a month, an activity or a region.',
    decline_reason: 'too_vague',
    suggested_question: null,
  }),
  [longQuestion]: () =>
    apiEvents(
      named(
        apiSearchOnly(sample('climbing'), 'model_unavailable'),
        longQuestion,
        'ans_long',
      ),
    ),
  // the model wrote, and too little of it held
  'too little held': () => {
    const events = apiEvents(
      named(apiAnswer(sample('climbing')), 'too little held', 'ans_little'),
    )
    return [
      ...events.filter(({ event }) => event === 'answer' || event === 'places'),
      {
        event: 'done',
        data: {
          outcome: 'no_information',
          not_checked:
            'The travel guide has passages close to this, but they do not clearly answer the question.',
          decline_reason: 'not_supported',
        },
      },
    ]
  },
  'nothing about two': () =>
    apiEvents(
      named(apiAnswer(sample('climbing')), 'nothing about two', 'ans_two'),
    ).filter(
      ({ event, data }) =>
        event !== 'claim' ||
        !('place_id' in data) ||
        !['ton-sai', 'hampi'].includes(data.place_id),
    ),
  'budget by search': () =>
    apiEvents({
      ...named(
        apiSearchOnly(sample('climbing'), 'model_unavailable'),
        'budget by search',
        'ans_budget',
      ),
      not_checked:
        'Prices in the guide can be old, so the $1,500 limit is not checked.',
    }),
  // weather for some of them only, and one of the two searches was too slow
  'some weather': () => {
    const answer = apiSearchOnly(sample('climbing'), 'model_unavailable')
    const events = apiEvents(
      named(
        partlyWithout(answer, (at) => at === 1 || at === 3),
        'some weather',
        'ans_some',
      ),
    )
    const done = events.at(-1)!
    return [
      ...events.slice(0, -1),
      { ...done, data: { ...done.data, partial: true } } as ApiAnswerEvent,
    ]
  },
  'one place': () => {
    const answer = apiSearchOnly(sample('surf'), 'model_unavailable')
    return apiEvents({
      ...named(answer, 'one place', 'ans_one'),
      places: answer.places.slice(0, 1),
    })
  },
  'model fails': () => {
    const events = apiEvents(
      named(apiAnswer(sample('climbing')), 'model fails', 'ans_fails'),
    )
    return [
      ...events.filter(({ event }) => event !== 'claim' && event !== 'done'),
      {
        event: 'mode',
        data: {
          mode: 'search_only',
          reason: 'model_unavailable',
          resets_at: null,
        },
      },
      events.at(-1)!,
    ]
  },
  'breaks after places': () => [
    ...apiEvents(
      named(apiAnswer(sample('climbing')), 'breaks after places', 'ans_gone'),
    ).slice(0, 5),
    'break',
  ],
  'breaks early': () => [
    apiEvents(
      named(apiAnswer(sample('climbing')), 'breaks early', 'ans_gone'),
    )[0]!,
    'break',
  ],
  // broke, but the API had finished it
  'breaks late': () => [
    ...apiEvents(apiAnswer(sample('climbing'))).slice(0, 4),
    'break',
  ],
  'fails after places': () => [
    ...apiEvents(
      named(apiAnswer(sample('climbing')), 'fails after places', 'ans_gone'),
    ).slice(0, 2),
    {
      event: 'error',
      data: { code: 'internal_error', title: 'Failed', status: 500 },
    },
  ],
  // nothing could be shown, and the API says why
  'slow twice': () => [tooSlow()],
  'our fault': () => [
    {
      event: 'error',
      data: {
        code: 'internal_error',
        title: 'Failed',
        status: 500,
        counted: false,
      },
    },
  ],
  'answered before': () =>
    apiEvents({
      ...named(apiAnswer(sample('aurora')), 'answered before', 'ans_before'),
      phrases: [],
      cached: true,
    }),
  // places first, and then the model's choice
  'found and kept': () =>
    chosen('ans_kept', [
      'ton-sai',
      'rai-leh',
      'tenerife',
      'waterval-boven',
      'hampi',
    ]),
  'found and ordered': () => chosen('ans_ordered', searchOrder),
  'found and dropped': () =>
    chosen('ans_dropped', searchOrder, [
      'ton-sai',
      'rai-leh',
      'waterval-boven',
    ]),
  'found and new': () =>
    chosen(
      'ans_new',
      ['tromso', 'hampi', 'ton-sai', 'kyoto', 'tenerife'],
      ['ton-sai', 'rai-leh', 'tenerife', 'waterval-boven'],
    ),
  'found and waiting': () => [
    ...chosen('ans_waiting', searchOrder).slice(0, 2),
    'hold',
  ],
  'found and declined': () => [
    ...chosen('ans_declining', searchOrder).slice(0, 2),
    ending({
      outcome: 'no_information',
      not_checked: 'None of these passages answers the question.',
      decline_reason: 'not_in_guide',
    }),
  ],
  'still searching': () => [
    ...apiEvents(apiSearchOnly(sample('climbing'), 'model_unavailable')).slice(
      0,
      1,
    ),
    'hold',
  ],
  'found and misspelled': () => [
    ...chosen('ans_misspelled', searchOrder).slice(0, 2),
    ending({
      outcome: 'no_information',
      not_checked:
        'We could not match a place name in your question. Check the spelling.',
      decline_reason: 'unknown_place',
      suggested_question: 'Climbing in Krabi',
    }),
  ],
  'found and failed': () => [
    ...chosen('ans_failing', searchOrder, searchOrder).slice(0, 3),
    failed,
    ending({}),
  ],
  'found and broken': () => [
    ...chosen('ans_gone', searchOrder).slice(0, 2),
    'break',
  ],
  // the first place's sentences are whole, and one of the second's is there
  'half written': () => {
    const events = apiEvents(
      named(apiAnswer(sample('climbing')), 'half written', 'ans_half'),
    )
    const second = events.findIndex(
      ({ data }) => 'place_id' in data && data.place_id === 'rai-leh',
    )
    return [...events.slice(0, second + 1), 'hold']
  },
  // stands still while writing, for as long as somebody listens
  'still writing': () => [
    ...apiEvents(
      named(apiAnswer(sample('climbing')), 'still writing', 'ans_still'),
    ).slice(0, 5),
    'hold',
  ],
}

/** What the API would keep: every scenario that ends, put together again. */
const keptScenarios = new Map(
  Object.values(scenarios).flatMap((steps) => {
    let view: AnswerView | undefined
    for (const step of steps()) {
      if (typeof step === 'string') return []
      view = applyAnswerEvent(view, step)
    }
    return view?.stage === 'done' ? [[view.answer.id, view.answer]] : []
  }),
)

/** Finished answers with an address of their own, for the pages they lead to. */
const searched: ApiAnswer = {
  ...apiSearchOnly(sample('climbing'), 'model_unavailable'),
  id: 'ans_searched',
}
/** The API needs seconds for this one, longer than a place page waits. */
const slowAnswer: ApiAnswer = {
  ...apiAnswer(sample('climbing')),
  id: 'ans_slow',
}

const problem = (
  response: ServerResponse,
  status: number,
  code: string,
  more: { fields?: Record<string, string>; headers?: object } = {},
) => {
  response.writeHead(status, {
    'content-type': 'application/problem+json',
    ...more.headers,
  })
  response.end(
    JSON.stringify({
      type: 'about:blank',
      title: code,
      status,
      detail: 'Example problem.',
      code,
      fields: more.fields,
    }),
  )
}

async function ask(request: IncomingMessage, response: ServerResponse) {
  let body = ''
  for await (const chunk of request) body += chunk
  if (!request.headers['x-csrf-token'])
    return problem(response, 403, 'invalid_csrf_token')
  const { question } = JSON.parse(body) as { question: string }
  if (question === 'refused')
    return problem(response, 422, 'validation_error', {
      fields: { question: 'Write the question in one line.' },
    })
  if (question === 'search away')
    return problem(response, 503, 'search_unavailable')
  if (question === 'far too many')
    return problem(response, 429, 'rate_limited', {
      headers: {
        'retry-after': '240',
        'access-control-expose-headers': 'Retry-After',
      },
    })
  // the wait is over after a second, and then it is answered
  if (question.startsWith('too many')) {
    const seen = tooMany.has(question)
    tooMany.add(question)
    if (!seen)
      return problem(response, 429, 'rate_limited', {
        headers: {
          'retry-after': '1',
          'access-control-expose-headers': 'Retry-After',
        },
      })
  }
  // the first try is too slow, and the next finds places
  if (question.startsWith('slow once') && !slowBefore.has(question)) {
    slowBefore.add(question)
    return void stream(response, [tooSlow()])
  }
  const known = allAnswers.find((answer) => answer.question === question)
  const steps: Step[] =
    scenarios[question]?.() ?? apiEvents(apiAnswer(known ?? sample('climbing')))
  await stream(
    response,
    steps,
    Number(request.headers['x-pace']),
    Number(request.headers['x-choosing']),
  )
}
const tooMany = new Set<string>()
const slowBefore = new Set<string>()

/** `pace` is the time before each event, for tests and pictures of a slow answer. */
async function stream(
  response: ServerResponse,
  steps: Step[],
  pace = 0,
  /** While the model chooses: before the first event after `candidates`. */
  choosing = 0,
) {
  response.writeHead(200, {
    'content-type': 'text/event-stream',
    'cache-control': 'no-store',
  })
  response.write(': hello\n\n')
  for (const [index, step] of steps.entries()) {
    const before = steps[index - 1]
    if (typeof before === 'object' && before.event === 'candidates')
      await sleep(choosing)
    await sleep(pace || (step !== 'break' && index < 3 ? 60 : 8))
    if (response.destroyed || step === 'hold') return
    if (step === 'break') return response.destroy()
    response.write(
      `id: ${index + 1}\nevent: ${step.event}\ndata: ${JSON.stringify(step.data)}\n\n`,
    )
  }
  response.end()
}

/**
 * The home page's answer. `EXAMPLE_ANSWER=written` or `missing` starts this API
 * with another one, for pictures: every visitor's page shares it.
 */
function example(): ApiExampleAnswer | undefined {
  const kind = process.env.EXAMPLE_ANSWER
  if (kind === 'missing') return undefined
  const answer =
    kind === 'written'
      ? apiAnswer(sample('climbing'))
      : apiSearchOnly(sample('climbing'), 'model_unavailable')
  // its own id opens the finished answer
  return { ...answer, id: 'ans_climbing', generated_at: answer.created_at }
}

/**
 * `CHANGES=slow` or `older-api` starts this API with a newest edit that took
 * long, or without the two newer fields, for pictures.
 */
function changesOf(kind: string | undefined): ApiChange[] {
  const all = apiChanges()
  if (kind === 'older-api')
    return all.map((change) => ({
      ...change,
      searchable_at: undefined,
      bot: undefined,
    }))
  if (kind === 'slow') {
    const [newest, ...rest] = all
    return [{ ...newest!, searchable_at: '2026-12-25T06:02:10Z' }, ...rest]
  }
  return all
}

/** The same edit, made a minute ago and searchable as fast. */
function justNow(change: ApiChange): ApiChange {
  const at = Date.now() - 60_000
  const moved = { ...change, edited_at: new Date(at).toISOString() }
  if (!change.searchable_at) return moved
  const delay = Date.parse(change.searchable_at) - Date.parse(change.edited_at)
  return { ...moved, searchable_at: new Date(at + delay).toISOString() }
}

/** The climbing answer with the longest words a cell can get. */
function longNames(): ApiAnswer {
  const answer = structuredClone(apiAnswer(sample('climbing')))
  const { place } = answer.places[0]!
  place.name = 'Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch'
  for (const claim of answer.claims)
    if (claim.place_id === place.id)
      answer.passages[claim.cite.passage_id]!.section =
        'Donaudampfschifffahrtselektrizitaetenhauptwerk'
  return { ...answer, id: 'ans_long_names' }
}

/** How often each place without weather was read. A test uses a name of its own. */
const weatherReads = new Map<string, number>()

function read(url: URL): unknown {
  const [, , kind, id] = url.pathname.split('/')
  if (kind === 'changes') {
    const all = changesOf(process.env.CHANGES)
    // How it works asks for one, and shows it only when it is new
    if (url.searchParams.get('limit') === '1')
      return { items: [justNow(all[0]!)], next_cursor: null }
    const from = Number(url.searchParams.get('cursor') ?? 0)
    // a small page, so that a second one exists
    const limit = Math.min(13, Number(url.searchParams.get('limit') ?? 25))
    return {
      items: all.slice(from, from + limit),
      next_cursor: from + limit < all.length ? String(from + limit) : null,
      complete_since: changesCompleteSince,
    }
  }
  if (kind === 'answers' && id === 'example') return example()
  if (kind === 'answers' && id === 'ans_long_names') return longNames()
  // over the length that is folded, and yet not cut on a phone
  if (kind === 'answers' && id === 'ans_longer')
    return named(
      searched,
      'Somewhere warm in February with good climbing, under $1,500 for a week, and safe to go alone',
      id,
    )
  if (kind === 'answers')
    return (
      [searched, slowAnswer].find((answer) => answer.id === id) ??
      allAnswers.map(apiAnswer).find((answer) => answer.id === id) ??
      keptScenarios.get(id ?? '')
    )
  if (kind !== 'places' || !id) return undefined
  if (id === 'featured') return { places: apiFeatured() }
  if (id === 'too-large') {
    // a region that spans countries
    const page = apiPlacePage('tromso')
    return {
      ...page,
      place: {
        ...page.place,
        id,
        name: 'Scandinavia',
        kind: 'region',
        region: null,
        country: null,
        climate: null,
        climate_status: 'no_location',
        advisory: null,
        advisory_status: 'no_country',
      },
      inside: [
        { id: 'tromso', name: 'Tromsø' },
        { id: 'hampi', name: 'Scandinavia/Hampi' },
      ],
    }
  }
  if (id === 'below-another') {
    // a step above it has a page
    const page = apiPlacePage('tromso')
    return {
      ...page,
      place: { ...page.place, id },
      breadcrumb: [
        { id: 'el-salvador', name: 'El Salvador' },
        { id, name: 'Tromsø' },
      ],
    }
  }
  if (id === 'level-4') {
    const page = apiPlacePage('tromso')
    return {
      ...page,
      place: {
        ...page.place,
        id,
        advisory: {
          ...page.place.advisory,
          level: 4,
          label: 'DO NOT TRAVEL',
          reason: 'armed conflict',
        },
      },
    }
  }
  // `no-weather-limit` and so on. A page asks twice when there is no weather,
  // so `then-limit-…` changes from queued to that when it is looked at again,
  // and `weather-…` has its weather then.
  const [, first, state] =
    /^(no-weather|then|weather)(?:-(.+))?$/.exec(id) ?? []
  if (first) {
    const { place, ...page } = apiPlacePage('tromso')
    const reads = (weatherReads.get(id) ?? 0) + 1
    weatherReads.set(id, reads)
    const again = reads > 2
    if (first === 'weather' && again)
      return { ...page, place: { ...place, id } }
    const now =
      first === 'then'
        ? again
          ? state?.split('-')[0]
          : 'queued'
        : first === 'no-weather'
          ? state
          : undefined
    return { ...page, place: { ...withoutWeather(place, now), id } }
  }
  if (!findPlace(id)) return undefined
  const from = url.searchParams.get('answer')
  // the page's own cites come only from what a model wrote
  if (from === searched.id)
    return { ...apiPlacePage(id), question: searched.question }
  if (from === slowAnswer.id) return apiPlacePage(id, sample('climbing'))
  return apiPlacePage(
    id,
    allAnswers.find((answer) => `ans_${answer.id}` === from),
  )
}

/** Answers the product's routes; false leaves the request to others. */
export function travelApi(
  request: IncomingMessage,
  response: ServerResponse,
  url: URL,
) {
  if (!/^\/v1\/(answers|places|changes)(\/|$)/.test(url.pathname)) return false
  response.setHeader(
    'access-control-allow-origin',
    request.headers.origin ?? '*',
  )
  response.setHeader('access-control-allow-credentials', 'true')
  if (request.method === 'OPTIONS') {
    response.writeHead(204, {
      'access-control-allow-headers': 'content-type, x-csrf-token',
      'access-control-allow-methods': 'GET, POST',
    })
    response.end()
  } else if (request.method === 'POST') void ask(request, response)
  else {
    const body = read(url)
    const send = () => {
      if (body === undefined) return problem(response, 404, 'not_found')
      response.writeHead(200, { 'content-type': 'application/json' })
      response.end(JSON.stringify(body))
    }
    if (url.pathname.endsWith(`/answers/${slowAnswer.id}`))
      setTimeout(send, 3000)
    else send()
  }
  return true
}
