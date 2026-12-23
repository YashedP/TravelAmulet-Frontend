'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react'

import type { Place } from '@/fixtures/travel'
import { cn } from '@/lib/utils'
import { fahrenheit, monthNames } from '@/lib/travel/format'

import { heat } from './heat'

export type MonthControl = {
  month: number
  setMonth: (month: number) => void
}

/** Sets the month every frame below it stands on. */
export function MonthScope({
  month,
  className,
  children,
}: {
  month: number
  className?: string
  children: ReactNode
}) {
  return (
    <div className={className} style={{ '--month': month } as CSSProperties}>
      {children}
    </div>
  )
}

/** Press or drag anywhere along the year to choose a month. */
export function MonthTrack({
  setMonth,
  month,
  className,
  children,
}: MonthControl & { className: string; children: ReactNode }) {
  const [dragging, setDragging] = useState(false)
  const pick = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const at = Math.floor(((event.clientX - box.left) / box.width) * 12)
    const next = Math.min(11, Math.max(0, at))
    if (next !== month) setMonth(next)
  }
  return (
    <div
      className={cn(className, dragging && 'v3-dragging')}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        setDragging(true)
        pick(event)
      }}
      onPointerMove={(event) => {
        if (dragging) pick(event)
      }}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
    >
      {children}
      <div className="v3-frame" aria-hidden="true" />
    </div>
  )
}

export function YearStrip({
  place,
  ...control
}: MonthControl & { place: Place }) {
  return (
    <MonthTrack className="v3-strip" {...control}>
      {place.weather.map((weather, month) => {
        const high = fahrenheit(weather.highC)
        return (
          <div
            className="v3-cell"
            key={monthNames[month]}
            data-heat={heat(high)}
          >
            {monthNames[month]?.slice(0, 3)}
            <b>{high}</b>
          </div>
        )
      })}
    </MonthTrack>
  )
}

/** The same choice for the keyboard and for screen readers. */
export function MonthStepper({ month, setMonth }: MonthControl) {
  return (
    <span className="v3-month">
      <button
        type="button"
        aria-label="Previous month"
        onClick={() => setMonth((month + 11) % 12)}
      >
        <ChevronLeft aria-hidden="true" />
      </button>
      <output>{monthNames[month]}</output>
      <button
        type="button"
        aria-label="Next month"
        onClick={() => setMonth((month + 1) % 12)}
      >
        <ChevronRight aria-hidden="true" />
      </button>
    </span>
  )
}
