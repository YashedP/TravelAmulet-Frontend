/**
 * The product's part of the API, as the Go API sends it. `docs/api-needs.md`
 * explains it, with examples made from the sample data by `api-example.ts`.
 */

/** Offsets count Unicode code points into `passage.text`; `end` is exclusive. */
export type ApiCite = {
  passage_id: string
  start: number
  end: number
  /** The same words again, so a wrong offset is caught and never shown. */
  quote: string
}

/** Search without the model often knows the closest sentence, and else only the passage. */
export type ApiMatch = ApiCite | { passage_id: string }

export type ApiPassage = {
  id: string
  source: 'wikivoyage' | 'advisory'
  article: string
  /** The path of headings, such as `Get in > By plane`. */
  section: string
  url: string
  revision_id: number | null
  revised_at: string
  text: string
}

export type ApiMonth = { high_c: number; low_c: number; wet_days: number }

export type ApiClimate = {
  /** The spot the numbers were read at, when the place is larger than a town. */
  at: string | null
  /** January first, always twelve. */
  months: ApiMonth[]
  first_year: number
  last_year: number
  /** Must be named and linked wherever the numbers are shown (CC BY 4.0). */
  source: string
  source_url: string
}

export type ApiClimateStatus = 'ok' | 'no_location' | 'unavailable'

/** Why a place is `unavailable`. */
export type ApiClimateReason = 'queued' | 'daily_limit' | 'failed'

export type ApiAdvisoryStatus =
  'ok' | 'domestic' | 'no_country' | 'none_found' | 'unavailable'

export type ApiAdvisory = {
  country: string
  level: 1 | 2 | 3 | 4
  label: string
  reason: string | null
  /** Midnight UTC of the day it was issued. */
  issued_at: string
  /** When the department's list last held it. */
  checked_at: string
  /** The list could not be read for some days. */
  stale: boolean
  url: string
}

export type ApiPlace = {
  id: string
  name: string
  kind: 'town' | 'region' | 'country'
  region: string | null
  /** Null for a region that spans countries. */
  country: string | null
  article_url: string
  revised_at: string
  climate: ApiClimate | null
  climate_status: ApiClimateStatus
  /** Missing in answers and trips from before 25 December 2026. */
  climate_reason?: ApiClimateReason | null
  /** When the source's daily allowance starts again. Only for `daily_limit`. */
  climate_retry_at?: string | null
  advisory: ApiAdvisory | null
  advisory_status: ApiAdvisoryStatus
}

export type ApiNeed = {
  id: string
  label: string
  kind: 'weather' | 'guide' | 'safety'
}

export type ApiClaim = {
  place_id: string
  need_id: string
  kind: 'support' | 'caution'
  text: string
  cite: ApiCite
}

export type ApiLimitReason =
  'model_unavailable' | 'visitor_limit' | 'daily_limit'

export type ApiAnswerHead = {
  id: string
  question: string
  mode: 'written' | 'search_only'
  reason: ApiLimitReason | null
  resets_at: string | null
  month: number | null
  phrases: { text: string; need_id: string | null }[]
  needs: ApiNeed[]
  created_at: string
  /** The same question was answered before: its id and wording come back. */
  cached?: boolean
  /** Until when it can be read by its id. A saved trip's answer has none. */
  expires_at?: string
}

export type ApiRankedPlace = {
  rank: number
  place: ApiPlace
  matches: ApiMatch[]
}

export type ApiLeadSegment = {
  index: number
  text: string
  cite: ApiCite | null
}

/** Why there is no good information. The API may add one, so it can be another word. */
export type ApiDeclineReason =
  | 'live_information'
  | 'personal_advice'
  | 'not_travel'
  | 'impossible'
  | 'unknown_place'
  | 'too_vague'
  | 'limits_not_met'
  | 'not_in_guide'
  | 'not_supported'

/** How an answer ended. */
export type ApiAnswerEnd = {
  /**
   * `no_information` comes without places, or with them when too little of
   * what the model wrote about them held (`not_supported`).
   */
  outcome: 'answered' | 'no_information'
  /** What was not checked, or why there is no information. */
  not_checked: string | null
  /** Missing in answers and trips from before 24 December 2026. */
  decline_reason?: ApiDeclineReason | null
  /** The question with one misspelled place name corrected. Never asked by itself. */
  suggested_question?: string | null
  /** One of the two searches was too slow, and the other found this alone. */
  partial?: boolean
}

/** The whole answer in one piece: `GET /v1/answers/{id}`, and in a trip. */
export type ApiAnswer = ApiAnswerHead &
  ApiAnswerEnd & {
    places: ApiRankedPlace[]
    passages: Record<string, ApiPassage>
    lead: ApiLeadSegment[]
    claims: ApiClaim[]
  }

/** `GET /v1/answers/example`: a real answer the API picks about once a day. */
export type ApiExampleAnswer = ApiAnswer & {
  /** When the question was asked. */
  generated_at: string
}

/** Why nothing could be shown: `search_timeout`, `search_unavailable`, or another. */
export type ApiAnswerError = {
  code: string
  title: string
  status: number
  /** False when the question was given back to the visitor's allowance. */
  counted?: boolean
}

/** The stream of `POST /v1/answers`, in the order it is sent. */
export type ApiAnswerEvent =
  | { event: 'answer'; data: ApiAnswerHead }
  | {
      /** Before `places` and the same shape: what search found, not judged. */
      event: 'candidates' | 'places'
      data: { places: ApiRankedPlace[]; passages: Record<string, ApiPassage> }
    }
  | { event: 'lead'; data: ApiLeadSegment }
  | { event: 'claim'; data: ApiClaim }
  | {
      event: 'mode'
      data: {
        mode: 'search_only'
        reason: ApiLimitReason
        resets_at: string | null
      }
    }
  | { event: 'done'; data: ApiAnswerEnd }
  | { event: 'error'; data: ApiAnswerError }

export type ApiChange = {
  id: string
  article: string
  place_id: string | null
  section: string | null
  note: string | null
  bytes: number | null
  edited_at: string
  url: string
  /** When search knew the new text. Null when it did not come from the live feed. */
  searchable_at?: string | null
  /** Null when nobody knows. Both are missing from an older API. */
  bot?: boolean | null
}

/** What the changes page asks for at once. The API allows 100. */
export const changesPageSize = 50

export type ApiChangeList = {
  items: ApiChange[]
  next_cursor: string | null
  /** From when on every edit is listed. What is older is a selection. */
  complete_since: string | null
}

export type ApiFeaturedPlace = { id: string; name: string; climate: ApiClimate }

export type ApiPlacePage = {
  place: ApiPlace
  /** From the continent to the place itself. A step without a page has no id. */
  breadcrumb: { id: string | null; name: string }[]
  passages: ApiPassage[]
  /** Up to six places directly below this one. Missing from an older API. */
  inside?: { id: string; name: string }[]
  /** The cites of the answer the visitor came from, in these passages. */
  cites: ApiCite[]
  question: string | null
}

export type ApiTripSummary = {
  id: string
  /** The visitor's own name for it. */
  name: string | null
  saved_at: string
  answer_id: string
  question: string
  month: number | null
  places: { id: string; name: string; high_c: number | null }[]
}

export type ApiTripList = {
  items: ApiTripSummary[]
  next_cursor: string | null
}

export type ApiTrip = {
  id: string
  name: string | null
  saved_at: string
  answer: ApiAnswer
}
