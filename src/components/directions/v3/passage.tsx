import { getPassage, type Citation } from '@/fixtures/travel'
import { formatDay, splitQuote } from '@/lib/travel/format'

export function V3Passage({ cite }: { cite: Citation }) {
  const passage = getPassage(cite.passage)
  const { before, quote, after } = splitQuote(passage.text, cite.quote)
  const wiki = passage.source === 'wikivoyage'
  return (
    <figure className="v3-passage">
      <figcaption>
        <p>
          <b>{passage.article}</b>
        </p>
        <p>{passage.section}</p>
        <p>
          <a href={passage.url}>
            {wiki ? 'Open on Wikivoyage' : 'Open the advisory'}
          </a>
        </p>
        <p>
          {wiki ? 'Edited' : 'Issued'} {formatDay(passage.revisedAt)}
        </p>
      </figcaption>
      <blockquote cite={passage.url}>
        {before}
        <b>{quote}</b>
        {after}
      </blockquote>
    </figure>
  )
}
