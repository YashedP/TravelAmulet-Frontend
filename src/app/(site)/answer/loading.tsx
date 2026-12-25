import { Suspense } from 'react'

import { AnswerComing } from '@/components/travel/answer-page'
import { AnswerLoading } from '@/components/travel/answer-states'

export default function Loading() {
  return (
    // the page is built before anybody asks, so its first picture has no question
    <Suspense fallback={<AnswerLoading />}>
      <AnswerComing />
    </Suspense>
  )
}
