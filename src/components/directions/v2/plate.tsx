import { getPassage, type Citation } from '@/fixtures/travel'
import { formatDay, splitQuote } from '@/lib/travel/format'

/** The source passage, opened under the sentence it supports. */
export function V2Plate({ cite }: { cite: Citation }) {
  const passage = getPassage(cite.passage)
  const { before, quote, after } = splitQuote(passage.text, cite.quote)
  const wiki = passage.source === 'wikivoyage'
  return (
    <figure className="v2-plate">
      <p>
        <b>{passage.article}</b>, {passage.section}
      </p>
      <blockquote cite={passage.url}>
        {before}
        <b>{quote}</b>
        {after}
      </blockquote>
      <p>
        <a href={passage.url}>
          {wiki ? 'Open on Wikivoyage' : 'Open the advisory'}
        </a>
        , {wiki ? 'edited' : 'issued'} {formatDay(passage.revisedAt)}
      </p>
    </figure>
  )
}
