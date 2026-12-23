'use client'

import { useState } from 'react'

import { allAnswers, recentChanges } from '@/fixtures/travel'
import { formatBytes, formatDay } from '@/lib/travel/format'

import { V2Ask } from './ask'
import { V2Map, type Pin } from './map'
import { V2Shell } from './shell'
import { V2Try } from './try'

const pins: Pin[] = recentChanges.flatMap((change) =>
  change.lat === null || change.lon === null
    ? []
    : [
        {
          id: change.article,
          name: change.article,
          lat: change.lat,
          lon: change.lon,
        },
      ],
)

export function V2Home() {
  const [selected, setSelected] = useState<string | null>(null)
  const first = recentChanges[0]
  const show = (article: string) => {
    setSelected(article)
    // on a phone the map is above the list, so bring it back into view
    if (matchMedia('(max-width: 1023px)').matches)
      document.querySelector('.v2-ground')?.scrollIntoView({
        block: 'start',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      })
  }
  return (
    <V2Shell
      home
      map={
        <V2Map
          whole
          pins={pins}
          selected={selected}
          onSelect={(id) => setSelected(id || null)}
        />
      }
    >
      <div className="v2-home">
        <h1>Ask in plain English where to go.</h1>
        <p className="v2-sub">
          Get a few specific places, with reasons you can check and sources you
          can click.
        </p>
        <V2Ask placeholder={allAnswers[0]!.question} />
        <V2Try title="Try one of these" />
        <section className="v2-recent">
          <h2 className="v2-h">Recently changed places</h2>
          {first && (
            <p>
              Edits to the travel guide on {formatDay(first.at)}. Press one to
              find it on the map.
            </p>
          )}
          <ol>
            {recentChanges.map((change) => {
              const text = (
                <>
                  <b>{change.article}</b>
                  <span>
                    {change.note}, {formatBytes(change.bytes)}
                  </span>
                </>
              )
              return (
                <li key={change.url}>
                  {change.lat === null ? (
                    <div className="v2-recent-row">{text}</div>
                  ) : (
                    <button
                      type="button"
                      className="v2-recent-row"
                      aria-pressed={selected === change.article}
                      onClick={() => show(change.article)}
                    >
                      {text}
                    </button>
                  )}
                </li>
              )
            })}
          </ol>
        </section>
      </div>
    </V2Shell>
  )
}
