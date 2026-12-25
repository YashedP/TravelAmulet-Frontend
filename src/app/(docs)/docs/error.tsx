'use client'

import { PageError } from '@/components/travel/answer-states'

export default function DocsError({ retry }: { retry: () => void }) {
  return <PageError retry={retry} />
}
