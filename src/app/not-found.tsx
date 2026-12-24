import type { Metadata } from 'next'

import { MissingPage } from '@/components/travel/answer-states'
import { Shell } from '@/components/travel/shell'

export const metadata: Metadata = { title: 'Page not found' }

export default function NotFound() {
  return (
    <Shell>
      <MissingPage />
    </Shell>
  )
}
