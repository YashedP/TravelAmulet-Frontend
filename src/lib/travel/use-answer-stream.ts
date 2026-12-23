'use client'

import { useEffect, useMemo, useState } from 'react'

import type { Answer, Segment } from '@/fixtures/travel'

export type StreamPhase = 'searching' | 'writing' | 'done'

type StreamView = {
  phase: StreamPhase
  /** The opening paragraph as far as it is written. */
  lead: readonly Segment[]
  /** Claims written so far, counted across all places in order. */
  claims: number
}

const searchTicks = 14
const tickMs = 60
const ticksPerClaim = 4

const words = (text: string) => text.match(/\S*\s*/g)?.filter(Boolean) ?? []

/** The segments cut to the first `count` words. */
export function cutLead(lead: readonly Segment[], count: number) {
  const out: Segment[] = []
  let left = count
  for (const segment of lead) {
    if (left <= 0) break
    const parts = words(segment.text)
    out.push(
      parts.length <= left
        ? segment
        : { ...segment, text: parts.slice(0, left).join('') },
    )
    left -= parts.length
  }
  return out
}

export function streamAt(answer: Answer, tick: number): StreamView {
  const total = answer.lead.reduce(
    (sum, segment) => sum + words(segment.text).length,
    0,
  )
  const claims = answer.places.reduce(
    (sum, entry) => sum + entry.claims.length + (entry.caution ? 1 : 0),
    0,
  )
  const written = tick - searchTicks
  if (written <= 0) return { phase: 'searching', lead: [], claims: 0 }
  const shown = Math.floor(Math.max(0, written - total) / ticksPerClaim)
  return {
    phase: shown >= claims ? 'done' : 'writing',
    lead: cutLead(answer.lead, written),
    claims: Math.min(shown, claims),
  }
}

/**
 * Plays a sample answer the way the API will send it: places with weather and
 * advisory first, because search finishes before writing starts, then the
 * paragraph word by word, then each claim. Runs once, on a timer.
 */
export function useAnswerStream(answer: Answer, play: boolean): StreamView {
  const [tick, setTick] = useState(play ? 0 : Number.MAX_SAFE_INTEGER)
  useEffect(() => {
    if (!play) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = setInterval(
      () =>
        setTick((value) => {
          const next = still ? Number.MAX_SAFE_INTEGER : value + 1
          if (streamAt(answer, next).phase === 'done') clearInterval(timer)
          return next
        }),
      tickMs,
    )
    return () => clearInterval(timer)
  }, [answer, play])
  return useMemo(() => streamAt(answer, tick), [answer, tick])
}
