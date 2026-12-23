'use client'

import { PageError } from '@/components/travel/answer-states'

export default function SiteError({ retry }: { retry: () => void }) {
  return <PageError retry={retry} />
}
