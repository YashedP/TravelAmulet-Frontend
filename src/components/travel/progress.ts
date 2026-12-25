import { siteConfig } from '@/config/site'
import type { AnswerView } from '@/lib/api/travel'
import type { ApiAnswer } from '@/lib/api/travel-types'

export const noInformation = 'I don’t have good information on that.'

/** The API says why in a sentence. Answers from before it did have none. */
export const whyNothing = ({ not_checked: why }: ApiAnswer) =>
  why ??
  'No passage in the travel guide comes close enough to answer it, so I won’t guess.'

/**
 * What stands before the reason. When the question itself needs another word,
 * the reason says so alone: the guide has not been found wanting.
 */
export const noVerdict = ({ decline_reason: reason }: ApiAnswer) =>
  reason === 'unknown_place' || reason === 'too_vague' ? '' : noInformation

export const plural = (count: number) =>
  count === 1 ? '1 place' : `${count} places`

/** From here on the search has taken so long that the page says so. */
export const slowAfter = 3000

/**
 * What the page says while nothing has been found yet. Search alone takes
 * seconds. A model reads the question first, and nobody can say for how long.
 */
export const searching = (slow: boolean, written: boolean) =>
  !slow
    ? 'Searching the travel guide'
    : written
      ? 'Still searching.'
      : 'Still searching. This can take a few seconds.'

/** What a screen reader is told, once for each step and not for each claim. */
export function progress(view: AnswerView | undefined, slow = false) {
  // the same words until the end: the claims between are not worth a word each
  if (view?.candidates && view.stage !== 'done' && view.stage !== 'cut-off')
    return `Found ${plural(view.candidates.length)}. Checking them.`
  if (!view || view.stage === 'searching')
    return searching(
      slow,
      view ? view.answer.mode === 'written' : siteConfig.writtenAnswers,
    )
  const { stage, answer } = view
  const found = plural(answer.places.length)
  if (stage === 'writing' && answer.mode === 'written')
    return `Found ${found}. Writing the answer.`
  if (stage === 'done' && answer.outcome === 'no_information')
    return answer.places.length
      ? `${noVerdict(answer) || whyNothing(answer)} Search found ${found}.`
      : `${noVerdict(answer)} ${whyNothing(answer)}`.trim()
  if (stage === 'done')
    return answer.mode === 'written'
      ? `The answer is ready, with ${found}.`
      : `Found ${found}.`
  return ''
}
