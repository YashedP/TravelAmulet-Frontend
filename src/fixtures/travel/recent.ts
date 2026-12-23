import type { RecentChange } from './types'

const diff = (id: number) => `https://en.wikivoyage.org/w/index.php?diff=${id}`

/** Real edits read from the recent changes API on 2026-12-23, newest first. */
export const recentChanges: readonly RecentChange[] = [
  {
    article: 'Bacolor',
    section: 'Eat',
    note: "Added listing for Granda's Sweets & Delicacies",
    bytes: 410,
    at: '2026-12-23T08:38:24Z',
    url: diff(5470143),
  },
  {
    article: 'Căușeni',
    section: 'Drink',
    note: 'Drink section edited',
    bytes: 3894,
    at: '2026-12-23T08:14:06Z',
    url: diff(5470111),
  },
  {
    article: 'Sacheon',
    section: null,
    note: 'Added cycling and hiking information',
    bytes: 958,
    at: '2026-12-23T08:03:06Z',
    url: diff(5470096),
  },
  {
    article: 'Luxembourg (city)',
    section: 'Quarters',
    note: 'Quarters section edited',
    bytes: 315,
    at: '2026-12-23T07:56:08Z',
    url: diff(5470094),
  },
  {
    article: 'Inuvik',
    section: 'By air',
    note: 'Copyedit',
    bytes: -10,
    at: '2026-12-23T07:51:25Z',
    url: diff(5470092),
  },
  {
    article: 'Bacolor',
    section: 'Sleep',
    note: 'Added listing for Vicsville Private Villas & Resort',
    bytes: 329,
    at: '2026-12-23T08:30:38Z',
    url: diff(5470136),
  },
  {
    article: 'Căușeni',
    section: 'Eat',
    note: 'Eat section edited',
    bytes: 3711,
    at: '2026-12-23T08:10:37Z',
    url: diff(5470104),
  },
  {
    article: 'Sacheon',
    section: null,
    note: 'Expanded guide: history, orientation, climate, bus terminals, new See, Do, Buy, Drink and Sleep listings',
    bytes: 11151,
    at: '2026-12-23T07:25:56Z',
    url: diff(5470071),
  },
]
