'use client'

import Link from 'next/link'
import { useMemo, useRef, useState } from 'react'

import { CiteLink } from '@/components/directions/cite-link'
import { getPassage, getPlace, type Answer } from '@/fixtures/travel'
import {
  advisoryLine,
  fahrenheit,
  monthNames,
  monthWeather,
  weatherLine,
} from '@/lib/travel/format'
import { travelPaths, type AnswerState } from '@/lib/travel/routes'
import { useAnswerStream } from '@/lib/travel/use-answer-stream'

import { V2Map, type Pin } from './map'
import { V2Plate } from './plate'
import { V2Shell } from './shell'

const regions: Record<string, string> = { lakes: 'alps', japan: 'japan' }

export function V2Answer({
  answer,
  state,
}: {
  answer: Answer
  state: AnswerState
}) {
  const searchOnly = state === 'search-only'
  const stream = useAnswerStream(answer, state === 'streaming')
  const [selected, setSelected] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const list = useRef<HTMLOListElement>(null)
  const pins = useMemo<Pin[]>(
    () =>
      answer.places.map((entry, index) => {
        const place = getPlace(entry.place)
        return {
          id: place.slug,
          rank: index + 1,
          name: place.name,
          note: `${fahrenheit(monthWeather(place, answer.month).highC)}°F`,
          lat: place.lat,
          lon: place.lon,
          map: place.map,
        }
      }),
    [answer],
  )
  const toggle = (key: string) => setOpen(open === key ? null : key)
  // a pin brings its place into the panel; a place in the panel moves the map
  const fromMap = (slug: string) => {
    setSelected(slug || null)
    if (slug)
      list.current
        ?.querySelector(`[data-place="${CSS.escape(slug)}"]`)
        ?.scrollIntoView({
          block: 'start',
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'instant'
            : 'smooth',
        })
  }
  const starts = answer.places.map((_, index) =>
    answer.places
      .slice(0, index)
      .reduce((sum, e) => sum + e.claims.length + (e.caution ? 1 : 0), 0),
  )
  const leadCite = open?.startsWith('lead-')
    ? answer.lead[Number(open.slice(5))]?.cite
    : undefined

  return (
    <V2Shell
      map={
        <V2Map
          pins={pins}
          region={regions[answer.id]}
          selected={selected}
          onSelect={fromMap}
        />
      }
    >
      <div className="v2-answer">
        <h1 className="v2-title">{answer.question}</h1>
        <p className="v2-status" role="status">
          {searchOnly &&
            'Written answers are unavailable right now. These are the places and passages that match best.'}
          {stream.phase === 'searching' && 'Reading the travel guide'}
        </p>
        {!searchOnly && stream.lead.length > 0 && (
          <>
            <p className="v2-lead">
              {stream.lead.map((segment, index) =>
                segment.cite ? (
                  <CiteLink
                    key={index}
                    className="v2-cite"
                    cite={segment.cite}
                    active={open === `lead-${index}`}
                    onPick={() => toggle(`lead-${index}`)}
                  >
                    {segment.text}
                  </CiteLink>
                ) : (
                  <span key={index}>{segment.text}</span>
                ),
              )}
            </p>
            {leadCite && <V2Plate cite={leadCite} />}
          </>
        )}
        <ol className="v2-places" ref={list}>
          {answer.places.map((entry, index) => {
            const place = getPlace(entry.place)
            const all = entry.caution
              ? [...entry.claims, entry.caution]
              : entry.claims
            const written = searchOnly
              ? entry.claims
              : all.slice(0, Math.max(0, stream.claims - starts[index]!))
            return (
              <li
                className="v2-place"
                key={place.slug}
                data-place={place.slug}
                data-selected={selected === place.slug || undefined}
              >
                <h2>
                  <span className="v2-rank">{index + 1}</span>
                  <Link href={travelPaths.place('2', place.slug, answer.id)}>
                    {place.name}
                  </Link>
                  <button
                    type="button"
                    className="v2-show"
                    aria-label={`Show ${place.name} on the map`}
                    onClick={() => setSelected(place.slug)}
                  >
                    Show on map
                  </button>
                </h2>
                <div className="v2-place-body">
                  <p>
                    {place.region}, {place.country}
                  </p>
                  <dl className="v2-facts">
                    <div>
                      <dt>{monthNames[answer.month]}</dt>
                      <dd>{weatherLine(place, answer.month)}</dd>
                    </div>
                    <div>
                      <dt>US advisory</dt>
                      <dd>
                        <a href={place.advisory.url}>{advisoryLine(place)}</a>
                        {place.advisory.reason &&
                          `, for ${place.advisory.reason}`}
                      </dd>
                    </div>
                  </dl>
                  <ul className="v2-claims">
                    {written.map((claim, at) => {
                      const key = `${place.slug}-${at}`
                      return (
                        <li key={key}>
                          <CiteLink
                            className="v2-claim"
                            cite={claim.cite}
                            active={open === key}
                            onPick={() => toggle(key)}
                          >
                            {claim === entry.caution && <b>Careful: </b>}
                            {searchOnly
                              ? `“${claim.cite.quote}”`
                              : claim.text}{' '}
                            <span className="v2-chip">
                              {getPassage(claim.cite.passage).section}
                            </span>
                          </CiteLink>
                          {open === key && <V2Plate cite={claim.cite} />}
                        </li>
                      )
                    })}
                  </ul>
                </div>
              </li>
            )
          })}
        </ol>
        {(searchOnly || stream.phase === 'done') && (
          <p className="v2-unchecked">
            <b>Not checked: </b>
            {answer.notChecked}
          </p>
        )}
      </div>
    </V2Shell>
  )
}
