import { normalizeOptionalUrl, normalizeRequiredUrl } from './url'

export const siteConfig = {
  name: 'TravelAmulet',
  title: 'TravelAmulet',
  description:
    'Ask in plain English where to go. Get a few specific places, with reasons you can check and sources you can click.',
  url: normalizeRequiredUrl(
    process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
    'NEXT_PUBLIC_APP_URL',
  ),
  apiBaseUrl: normalizeOptionalUrl(
    process.env.NEXT_PUBLIC_API_BASE_URL,
    'NEXT_PUBLIC_API_BASE_URL',
  ),
  supportEmail: 'hello@example.com',
  links: {
    repository: 'https://github.com/YashedP/TravelAmulet-Frontend',
  },
} as const
