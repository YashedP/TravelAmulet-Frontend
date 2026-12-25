'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  createContext,
  use,
  useRef,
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

/** Moves the frames of a scope while a finger or mouse is still down. */
const DragContext = createContext<(month: number | null) => void>(() => {})

/**
 * Sets the month every frame below it stands on. During a drag that is the
 * month under the pointer; the chosen month, with its numbers and its order,
 * follows when the pointer is released.
 */
export function MonthScope({
  month,
  className,
  children,
}: {
  month: number | null
  className?: string
  children: ReactNode
}) {
  const [dragged, setDragged] = useState<number | null>(null)
  const shown = dragged ?? month
  return (
    <DragContext value={setDragged}>
      <div
        className={
          cn(className, dragged !== null && 'ta-dragging') || undefined
        }
        data-whole-year={shown === null || undefined}
        style={{ '--ta-month': shown ?? 0 } as CSSProperties}
      >
        {children}
      </div>
    </DragContext>
  )
}

/** Less travel than this is a tap. */
const tapTravel = 8

/**
 * Tap a month, or drag sideways along the year. Nothing is chosen before the
 * release, so a swipe that scrolls the page changes nothing.
 */
export function MonthTrack({
  setMonth,
  className,
  children,
}: Pick<MonthControl, 'setMonth'> & {
  className: string
  children: ReactNode
}) {
  const setDragged = use(DragContext)
  const gesture = useRef<{ x: number; y: number; dragging: boolean } | null>(
    null,
  )
  const monthAt = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const at = Math.floor(((event.clientX - box.left) / box.width) * 12)
    return Math.min(11, Math.max(0, at))
  }
  const cancel = () => {
    gesture.current = null
    setDragged(null)
  }
  return (
    <div
      className={className}
      onPointerDown={(event) => {
        if (event.button !== 0 || !event.isPrimary) return
        gesture.current = {
          x: event.clientX,
          y: event.clientY,
          dragging: false,
        }
      }}
      onPointerMove={(event) => {
        const start = gesture.current
        if (!start || !event.isPrimary) return
        // the release happened somewhere else
        if (event.buttons === 0) return cancel()
        if (!start.dragging) {
          const across = Math.abs(event.clientX - start.x)
          const along = Math.abs(event.clientY - start.y)
          if (Math.max(across, along) < tapTravel) return
          if (along >= across) return cancel()
          event.currentTarget.setPointerCapture(event.pointerId)
          start.dragging = true
        }
        setDragged(monthAt(event))
      }}
      onPointerUp={(event) => {
        if (!gesture.current || !event.isPrimary) return
        cancel()
        setMonth(monthAt(event))
      }}
      onPointerCancel={cancel}
      onLostPointerCapture={(event) => {
        // a finger is first held by the cell it touched; that one lets go
        // when the drag starts
        if (event.target === event.currentTarget && gesture.current) cancel()
      }}
    >
      {children}
      <div className="ta-frame" aria-hidden="true" />
    </div>
  )
}

/** Three letters, one on a narrow window, and the whole name read aloud. */
export function MonthName({ month }: { month: number }) {
  const name = monthNames[month] ?? ''
  return (
    <>
      <span className="sr-only">{name}</span>
      <span aria-hidden="true">
        {name.slice(0, 1)}
        <span className="ta-rest">{name.slice(1, 3)}</span>
      </span>
    </>
  )
}

/**
 * The names of the months, once, above a table of years. Each one is a button:
 * the same direct choice for a finger, the keyboard and a screen reader. The
 * arrow keys move between them, so Tab stops here once.
 */
export function MonthHeader({
  month,
  setMonth,
}: {
  month: number
  setMonth: (month: number) => void
}) {
  return (
    <div
      className="ta-months"
      role="toolbar"
      aria-label="Month"
      onKeyDown={(event) => {
        const buttons = [...event.currentTarget.querySelectorAll('button')]
        const at = buttons.findIndex((button) => button === event.target)
        const to = {
          ArrowLeft: (at + 11) % 12,
          ArrowRight: (at + 1) % 12,
          Home: 0,
          End: 11,
        }[event.key]
        if (to === undefined) return
        event.preventDefault()
        buttons[to]?.focus()
      }}
    >
      {monthNames.map((name, index) => (
        <button
          key={name}
          type="button"
          aria-pressed={index === month}
          tabIndex={index === month ? 0 : -1}
          onClick={() => setMonth(index)}
        >
          <MonthName month={index} />
        </button>
      ))}
    </div>
  )
}

export function YearStrip({
  climate,
  setMonth,
  bare = false,
}: Pick<MonthControl, 'setMonth'> & {
  climate: ApiClimate
  /** Only the numbers, below a row that names the months. */
  bare?: boolean
}) {
  return (
    <MonthTrack className="ta-strip" setMonth={setMonth}>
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
            {bare ? (
              <span className="sr-only">{monthNames[month]}</span>
            ) : (
              <MonthName month={month} />
            )}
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

/**
 * What the strips show, the way back to the month that was asked about, and
 * the stepper. The way back always has its place, so nothing moves under a
 * pointer that presses the stepper again.
 */
export function MonthRow({
  month,
  setMonth,
  asked,
}: {
  month: number | null
  setMonth: (month: number | null) => void
  /** The month of the question; null is the whole year. */
  asked: number | null
}) {
  const controls = useRef<HTMLSpanElement>(null)
  return (
    <div className="ta-month-row">
      <span>Daytime high, °F</span>
      <span className="ta-month-controls" ref={controls}>
        <button
          type="button"
          className="ta-back"
          data-idle={month === asked || undefined}
          onClick={() => {
            setMonth(asked)
            // the button leaves, so the focus goes to its neighbour
            controls.current
              ?.querySelector<HTMLElement>('.ta-month button')
              ?.focus()
          }}
        >
          Back to {asked === null ? 'the whole year' : monthLabel(asked)}
        </button>
        <MonthStepper month={month} setMonth={setMonth} />
      </span>
    </div>
  )
}
