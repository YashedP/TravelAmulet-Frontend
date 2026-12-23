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
    lat: 14.998, // the town; the article itself carries 14.45, 120.95
    lon: 120.65,
  },
  {
    article: 'Căușeni',
    section: 'Drink',
    note: 'Drink section edited',
    bytes: 3894,
    at: '2026-12-23T08:14:06Z',
    url: diff(5470111),
    lat: null,
    lon: null,
  },
  {
    article: 'Sacheon',
    section: null,
    note: 'Added cycling and hiking information',
    bytes: 958,
    at: '2026-12-23T08:03:06Z',
    url: diff(5470096),
    lat: 35.066667,
    lon: 128.083333,
  },
  {
    article: 'Luxembourg (city)',
    section: 'Quarters',
    note: 'Quarters section edited',
    bytes: 315,
    at: '2026-12-23T07:56:08Z',
    url: diff(5470094),
    lat: 49.611667,
    lon: 6.13,
  },
  {
    article: 'Inuvik',
    section: 'By air',
    note: 'Copyedit',
    bytes: -10,
    at: '2026-12-23T07:51:25Z',
    url: diff(5470092),
    lat: 68.3617,
    lon: -133.7306,
  },
]
