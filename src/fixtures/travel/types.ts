export type Passage = {
  id: string
  source: 'wikivoyage' | 'advisory'
  article: string
  section: string
  url: string
  revision: number | null
  revisedAt: string
  text: string
}

export type MonthWeather = { highC: number; lowC: number; wetDays: number }

export type Advisory = {
  country: string
  level: 1 | 2 | 3 | 4
  label: string
  /** What the advisory names as its reason; null at level 1. */
  reason: string | null
  updatedAt: string
  url: string
  /** Null when the advisory has no summary text worth quoting. */
  passage: string | null
}

export type Climate = {
  /** The spot the numbers were read at, when the place is larger than a town. */
  at: string | null
  /** January first, always twelve. */
  months: readonly MonthWeather[]
}

export type PlaceKind = 'town' | 'region' | 'country'

export type Place = {
  slug: string
  name: string
  kind: PlaceKind
  /** Null for a country. */
  region: string | null
  country: string
  articleUrl: string
  revisedAt: string
  /** Null when no climate could be read. */
  climate: Climate | null
  /** Null for places in the United States. */
  advisory: Advisory | null
  passages: readonly string[]
}

/** The exact words in a passage that support a claim. */
export type Citation = { passage: string; quote: string }

/** A piece of the written answer. Text without a citation carries no fact. */
export type Segment = { text: string; cite?: Citation }

export type Claim = { need: string; text: string; cite: Citation }

/** One wish or limit read out of the question. */
export type Need = {
  id: string
  /** Short name for a column or label. */
  label: string
  kind: 'weather' | 'guide' | 'safety'
}

export type RankedPlace = {
  place: string
  claims: readonly Claim[]
  caution?: Claim
}

export type Answer = {
  id: string
  question: string
  /** The question again, cut where a phrase became a need. */
  phrases: readonly { text: string; need?: string }[]
  /** The month asked about, 0 is January. Null when the question names none. */
  month: number | null
  needs: readonly Need[]
  lead: readonly Segment[]
  places: readonly RankedPlace[]
  /** What the sources could not settle. Null when there is nothing to say. */
  notChecked: string | null
}

export type RecentChange = {
  article: string
  /** Section named by the editor, when they named one. */
  section: string | null
  /** The editor's own summary, when they wrote one. */
  note: string | null
  bytes: number
  at: string
  /** Seconds until search knew it, for edits of the live feed. */
  delay?: number
  bot?: boolean
  url: string
}

/** An answer someone kept. It is the answer as it was on that day. */
export type SavedTrip = { id: string; answer: string; savedAt: string }
