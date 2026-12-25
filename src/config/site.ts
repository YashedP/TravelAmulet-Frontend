import { normalizeOptionalUrl, normalizeRequiredUrl } from './url'

export const siteConfig = {
  name: 'TravelAmulet',
  title: 'TravelAmulet',
  description:
    'Ask in plain English where to go. Get up to five places, each with the travel guide’s own words and a link to them.',
  url: normalizeRequiredUrl(
    process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
    'NEXT_PUBLIC_APP_URL',
  ),
  apiBaseUrl: normalizeOptionalUrl(
    process.env.NEXT_PUBLIC_API_BASE_URL,
    'NEXT_PUBLIC_API_BASE_URL',
  ),
  /**
   * Whether a model writes answers on the live site. The API only says so with
   * an answer, and the home page has to say it before. When this turns true, the
   * text of how-it-works.tsx has to change too.
   */
  writtenAnswers: false,
  links: {
    repository: 'https://github.com/YashedP/TravelAmulet-Frontend',
    api: 'https://github.com/YashedP/TravelAmulet',
    issues: 'https://github.com/YashedP/TravelAmulet/issues',
  },
} as const
