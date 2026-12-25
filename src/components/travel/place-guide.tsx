'use client'

import Link from 'next/link'
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'

import type { ApiPassage, ApiPlacePage } from '@/lib/api/travel-types'
import { climateSpot, sectionLabel, shortName } from '@/lib/travel/format'
import { chaptersOf, type Found, type FoundPassage } from '@/lib/travel/found'
import { drawTime, opening } from '@/lib/travel/passage'
import { exampleQuestions } from '@/lib/travel/questions'

import { AskBox } from './ask'
import { ClimateSource } from './climate'
import { Whereabouts } from './matches'
import { YearStrip, type MonthControl } from './months'
import { Foldable, PassageText } from './passage'

/** The passages of the answer the visitor came from, open and first. */
export function FoundPassages({
  passages,
}: {
  passages: readonly FoundPassage[]
}) {
  if (passages.length === 0) return null
  return (
    <section className="ta-says">
      <h2 className="ta-h">Found for your question</h2>
      <dl>
        {passages.map(({ passage: { id, section, text }, cites, match }) => {
          const title = sectionLabel(section)
          return (
            <div key={id}>
              <dt>{title}</dt>
              <dd>
                <Foldable
                  text={text}
                  name={title}
                  open={cites.length > 0 || match !== undefined}
                >
                  <PassageText
                    text={text}
                    cites={match ? [match] : cites}
                    mark={(words, key) =>
                      match ? (
                        <b key={key}>{words}</b>
                      ) : (
                        <DrawnMark key={key}>{words}</DrawnMark>
                      )
                    }
                  />
                </Foldable>
              </dd>
            </div>
          )
        })}
      </dl>
    </section>
  )
}

/**
 * Every other chapter is one row that opens in place, also without script. An
 * introduction that is all there is stands open.
 */
export function MoreFromGuide({
  passages,
  found,
  children,
}: {
  passages: readonly ApiPassage[]
  found: readonly FoundPassage[]
  /** Where the rest of the article is. */
  children: ReactNode
}) {
  const chapters = chaptersOf(passages, found)
  return (
    <section className="ta-says">
      <h2 className="ta-h">
        {found.length > 0 ? 'More from the guide' : 'What the guide says'}
      </h2>
      {chapters.length > 0 && (
        <div className="ta-chapters">
          {chapters.map(({ name, parts }) => (
            <details key={name} open={chapters.length === 1}>
              <summary>
                <h3>{name}</h3>
                <span aria-hidden="true">
                  {opening(parts[0]!.passage.text)}
                </span>
              </summary>
              {parts.map(({ passage: { id, text }, heading }, at) => (
                <div className="ta-passage" key={id}>
                  {heading && heading !== parts[at - 1]?.heading && (
                    <h4>{heading}</h4>
                  )}
                  <PassageText text={text} />
                </div>
              ))}
            </details>
          ))}
        </div>
      )}
      {children}
    </section>
  )
}

/** The answer's other places, with the month that is being looked at. */
export function AlsoFound({
  others,
  credited,
  setMonth,
  href,
}: Pick<MonthControl, 'setMonth'> & {
  others: Found['others']
  /** The place's own chart shows where the weather comes from. */
  credited: boolean
  href: (id: string) => string
}) {
  if (others.length === 0) return null
  const credit = others.find(({ climate }) => climate)?.climate
  return (
    <section className="ta-also">
      <h2 className="ta-h">Also found for your question</h2>
      {credit && <p>Usual daytime high, °F</p>}
      <ul>
        {others.map((place) => {
          const spot = climateSpot(place)
          return (
            <li key={place.id}>
              <h3>
                <Link prefetch={false} href={href(place.id)}>
                  {shortName(place.name)}
                </Link>
              </h3>
              <Whereabouts place={place} />
              {spot && <p>Weather at {spot}</p>}
              {place.climate && (
                <YearStrip climate={place.climate} setMonth={setMonth} />
              )}
            </li>
          )
        })}
      </ul>
      {!credited && credit && <ClimateSource climate={credit} />}
    </section>
  )
}

/** The places directly below this one. */
export function PlacesInside({
  name,
  inside = [],
  href,
}: {
  name: string
  inside: ApiPlacePage['inside']
  href: (id: string) => string
}) {
  if (inside.length === 0) return null
  return (
    <section className="ta-inside">
      <h2 className="ta-h">Places in {name}</h2>
      <ul>
        {inside.map((place) => (
          <li key={place.id}>
            <Link prefetch={false} href={href(place.id)}>
              {shortName(place.name)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * The way on. Search ranks places and cannot answer about one, so the box asks
 * where to go. An example fills it and asks nothing: a question costs a part
 * of the visitor's allowance.
 */
export function AskWhereToGo() {
  const id = useId()
  const block = useRef<HTMLElement>(null)
  const [question, setQuestion] = useState('')
  return (
    <section className="ta-else" ref={block} aria-labelledby={id}>
      <h2 className="ta-h" id={id}>
        Ask where to go
      </h2>
      <AskBox value={question} onChange={setQuestion} />
      <ul className="ta-fill">
        {exampleQuestions.slice(0, 2).map((example) => (
          <li key={example}>
            <button
              type="button"
              className="ta-back"
              onClick={() => {
                setQuestion(example)
                block.current?.querySelector('textarea')?.focus()
              }}
            >
              {example}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Draws its marker once, when the words first come into view. */
function DrawnMark({ children }: { children: string }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const mark = ref.current
    if (!mark) return
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        mark.classList.add('ta-draw')
        seen.disconnect()
      },
      { threshold: 0.4 },
    )
    seen.observe(mark)
    return () => seen.disconnect()
  }, [])
  return (
    <mark
      className="ta-mark"
      ref={ref}
      style={{ '--ta-draw': `${drawTime(children)}ms` } as CSSProperties}
    >
      {children}
    </mark>
  )
}
