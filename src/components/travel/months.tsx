'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react'

import type { ApiClimate } from '@/lib/api/travel-types'
import { cn } from '@/lib/utils'
import { fahrenheit, monthLabel, monthNames } from '@/lib/travel/format'

import { heat } from './heat'

export type MonthControl = {
  /** Null is the whole year: nothing is framed. */
  month: number | null
  setMonth: (month: number) => void
}

/** Sets the month every frame below it stands on. */
export function MonthScope({
  month,
  className,
  children,
}: {
  month: number | null
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={className}
      data-whole-year={month === null || undefined}
      style={{ '--ta-month': month ?? 0 } as CSSProperties}
    >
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
      className={cn(className, dragging && 'ta-dragging')}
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
      <div className="ta-frame" aria-hidden="true" />
    </div>
  )
}

export function YearStrip({
  climate,
  ...control
}: MonthControl & { climate: ApiClimate }) {
  return (
    <MonthTrack className="ta-strip" {...control}>
      {climate.months.map((weather, month) => {
        const high = fahrenheit(weather.high_c)
        return (
          <div
            className="ta-cell"
            key={monthNames[month]}
            data-heat={heat(high)}
            // three digits need smaller ones on a phone
            data-wide={high > 99 || high < -9 || undefined}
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
    <span className="ta-month">
      <button
        type="button"
        aria-label="Previous month"
        onClick={() => setMonth(((month ?? 0) + 11) % 12)}
      >
        <ChevronLeft aria-hidden="true" />
      </button>
      <output>{monthLabel(month)}</output>
      <button
        type="button"
        aria-label="Next month"
        onClick={() => setMonth(month === null ? 0 : (month + 1) % 12)}
      >
        <ChevronRight aria-hidden="true" />
      </button>
    </span>
  )
}
