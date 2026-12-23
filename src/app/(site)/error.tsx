'use client'

import { AnswerError } from '@/components/travel/answer-states'

export default function SiteError({ retry }: { retry: () => void }) {
  return <AnswerError retry={retry} />
}
