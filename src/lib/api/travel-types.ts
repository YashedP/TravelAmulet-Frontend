/**
 * What the interface needs from the API. `docs/api-needs.md` explains it and
 * carries a full example made from the sample data by `travel-example.ts`.
 */

/** Offsets count Unicode code points into `passage.text`; `end` is exclusive. */
export type ApiCite = {
  passage_id: string
  start: number
  end: number
  /** The same words again, so a wrong offset is caught and never shown. */
  quote: string
}

/** Search without the model may know the passage and not the words. */
export type ApiMatch = ApiCite | { passage_id: string }

export type ApiPassage = {
  id: string
  source: 'wikivoyage' | 'advisory'
  article: string
  section: string
  url: string
  revision_id: number | null
  revised_at: string
  text: string
}

export type ApiClimate = {
  at: string | null
  months: { high_c: number; low_c: number; wet_days: number }[]
}

export type ApiAdvisory = {
  country: string
  level: 1 | 2 | 3 | 4
  label: string
  reason: string | null
  issued_at: string
  url: string
}

export type ApiPlace = {
  id: string
  name: string
  kind: 'town' | 'region' | 'country'
  region: string | null
  country: string
  article_url: string
  revised_at: string
  climate: ApiClimate | null
  advisory: ApiAdvisory | null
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

/** The whole answer in one piece: `GET /v1/answers/{id}`, and in a trip. */
export type ApiAnswer = ApiAnswerHead & {
  outcome: 'answered' | 'no_information'
  places: ApiRankedPlace[]
  passages: Record<string, ApiPassage>
  lead: ApiLeadSegment[]
  claims: ApiClaim[]
  not_checked: string | null
}

/** The stream of `POST /v1/answers`, in the order it is sent. */
export type ApiAnswerEvent =
  | { event: 'answer'; data: ApiAnswerHead }
  | {
      event: 'places'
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
  | {
      event: 'done'
      data: {
        outcome: 'answered' | 'no_information'
        not_checked: string | null
      }
    }
  | { event: 'error'; data: { code: string; title: string; status: number } }

export type ApiChange = {
  id: string
  article: string
  place_id: string | null
  section: string | null
  note: string | null
  bytes: number
  edited_at: string
  url: string
}

export type ApiTripSummary = {
  id: string
  saved_at: string
  answer_id: string
  question: string
  month: number | null
  places: { id: string; name: string; high_c: number | null }[]
}
