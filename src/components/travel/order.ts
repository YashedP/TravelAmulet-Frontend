'use client'

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react'

import type { AnswerView } from '@/lib/api/travel'
import type { ApiRankedPlace } from '@/lib/api/travel-types'

import { move, noMotion, quick, slide } from '@/lib/motion'

import { reading } from './lead'

/** `rank` is null while nobody has judged the place, or when it was not chosen. */
export type Row = { entry: ApiRankedPlace; rank: number | null }

const idOf = ({ place }: ApiRankedPlace) => place.id

/**
 * The order of the rows. Search's places stand there at once, without a rank.
 * When the choice comes they take its order in one move, unless the reader has
 * started to use the list: scrolled the page, or pressed or focused anything
 * in the list or its month bar. Then every row stays where it is, a new place
 * comes last, and `settle` makes the move when the reader asks for it.
 */
export function useRowOrder(
  list: RefObject<HTMLElement | null>,
  places: readonly ApiRankedPlace[],
  candidates: readonly ApiRankedPlace[] | undefined,
  stage: AnswerView['stage'],
) {
  const checking = stage === 'checking'
  const [started, setStarted] = useState(false)
  const [asked, setAsked] = useState(false)
  useEffect(() => {
    const element = list.current
    if (!checking || !element) return
    const start = () => setStarted(true)
    const scrolled = () => reading() && start()
    // the reader may have scrolled while the search was running
    const frame = requestAnimationFrame(scrolled)
    window.addEventListener('scroll', scrolled, { passive: true })
    element.addEventListener('pointerdown', start)
    element.addEventListener('focusin', start)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', scrolled)
      element.removeEventListener('pointerdown', start)
      element.removeEventListener('focusin', start)
    }
  }, [checking, list])

  const settled: Row[] = places.map((entry, at) => ({ entry, rank: at + 1 }))
  const chosen = new Map(settled.map((row) => [idOf(row.entry), row]))
  const seen = new Set(candidates?.map(idOf))
  const dropped = checking
    ? []
    : (candidates ?? []).filter((entry) => !chosen.has(idOf(entry)))
  /** Everything where it stands, and what is new after it. */
  const still: Row[] = [
    ...(candidates ?? []).map(
      (entry) => chosen.get(idOf(entry)) ?? { entry, rank: null },
    ),
    ...settled.filter(({ entry }) => !seen.has(idOf(entry))),
  ]
  const same =
    still.length === settled.length &&
    still.every(({ entry }, at) => idOf(entry) === idOf(settled[at]!.entry))
  const judged = candidates !== undefined && !checking
  const waiting = judged && started && !asked && !same

  // What was not chosen fades first, and then the others close up in one move.
  const [gone, setGone] = useState(judged)
  const leaving = judged && !waiting && !gone && dropped.length > 0
  useEffect(() => {
    if (!leaving) return
    const timer = setTimeout(() => setGone(true), noMotion() ? 0 : quick)
    return () => clearTimeout(timer)
  }, [leaving])

  const settle = () => setAsked(true)
  if (checking && candidates)
    return {
      rows: candidates.map((entry): Row => ({ entry, rank: null })),
      dropped,
      waiting,
      leaving,
      settle,
    }
  if (waiting || leaving)
    return {
      // a new row comes with the move
      rows: leaving ? still.slice(0, candidates?.length) : still,
      dropped: [],
      waiting,
      leaving,
      settle,
    }
  return { rows: settled, dropped, waiting, leaving, settle }
}

/** Not before the others have made room for it. */
const appear = [{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }]

const rowsOf = (list: HTMLElement | null) =>
  [
    ...(list?.querySelectorAll<HTMLElement>('[data-place], [data-trip]') ?? []),
  ].filter((row) => row.offsetHeight > 0) // a phone hides some

const nameOf = ({ dataset }: HTMLElement) => dataset.place ?? dataset.trip ?? ''
/** offsetTop ignores a move that is still playing. */
const topsOf = (list: HTMLElement | null) =>
  new Map(rowsOf(list).map((row) => [nameOf(row), row.offsetTop]))

/**
 * Glides the rows to their new places when their order changes: once, all
 * together, in the time the month's frame takes. A new row appears at the end.
 * The returned function reads where the rows stand: call it before changing the
 * order, when the window may have changed since they were last drawn.
 */
export function useGlide(
  list: RefObject<HTMLElement | null>,
  order: string,
  on = true,
) {
  const last = useRef({ order, tops: new Map<string, number>() })
  useLayoutEffect(() => {
    const rows = rowsOf(list.current)
    const tops = topsOf(list.current)
    const before = last.current
    last.current = { order, tops }
    if (!on || before.order === order || before.tops.size === 0 || noMotion())
      return
    const table = rows[0]?.closest('table')
    const moves = rows.flatMap((row) => {
      const from = before.tops.get(nameOf(row))
      const by = from === undefined ? undefined : from - row.offsetTop
      if (by === 0) return []
      // a row of a real table moves by its cells, which every browser can do
      const parts =
        getComputedStyle(row).display === 'table-row-group'
          ? [...row.querySelectorAll<HTMLElement>('tr > *')]
          : [row]
      return parts.map((part) =>
        part.animate(by === undefined ? appear : slide(by), move),
      )
    })
    if (!table || moves.length === 0) return
    // rows that cross each other are not read through each other
    table.dataset.moving = 'true'
    void Promise.allSettled(moves.map((move) => move.finished)).then(() => {
      delete table.dataset.moving
    })
  })
  return () => {
    last.current.tops = topsOf(list.current)
  }
}

/**
 * When no choice comes after all, the page becomes the list of what search
 * found, with the same places. For a reader who uses them already, or who saw
 * them move once, they stay where they stood: each row keeps its height, and
 * the page is scrolled, or the list moved down, by what is missing. For anybody
 * else this is the one move, and the list closes up under the reason.
 */
export function useKeptPlaces(
  page: RefObject<HTMLElement | null>,
  { written, on }: { written: boolean; on: boolean },
) {
  const seen = useRef({
    stood: new Map<string, { top: number; height: number }>(),
    order: '',
    hold: false,
  })
  useLayoutEffect(() => {
    const element = page.current
    if (!on || !element) return
    const before = seen.current
    if (written) {
      const keep = () => {
        const rows = rowsOf(element)
        before.stood = new Map(
          rows.map((row) => [
            row.dataset.place!,
            {
              top: row.getBoundingClientRect().top,
              height: row.offsetHeight,
            },
          ]),
        )
        const order = [...before.stood.keys()].join()
        if (reading() || (before.order && before.order !== order))
          before.hold = true
        before.order = order
      }
      const use = () => {
        before.hold = true
      }
      keep()
      window.addEventListener('scroll', keep, { passive: true })
      element.addEventListener('pointerdown', use)
      element.addEventListener('focusin', use)
      return () => {
        window.removeEventListener('scroll', keep)
        element.removeEventListener('pointerdown', use)
        element.removeEventListener('focusin', use)
      }
    }
    const { stood, hold } = before
    if (stood.size === 0) return
    before.stood = new Map()
    const rows = rowsOf(element).filter((row) => stood.has(row.dataset.place!))
    const was = (row: HTMLElement) => stood.get(row.dataset.place!)!
    const missing = (row: HTMLElement) =>
      was(row).top - row.getBoundingClientRect().top
    if (!hold) {
      if (noMotion()) return
      for (const [row, by] of rows.map((row) => [row, missing(row)] as const))
        row.animate(slide(by), move)
      return
    }
    for (const row of rows) row.style.minHeight = `${was(row).height}px`
    // the first one that can be seen
    const row = rows.find((row) => was(row).top + was(row).height > 0)
    if (!row) return
    if (reading()) window.scrollBy({ top: -missing(row), behavior: 'instant' })
    // the page cannot be scrolled further up than its top
    const left = missing(row)
    const list = row.parentElement
    if (left > 0 && list) {
      const { marginTop } = getComputedStyle(list)
      list.style.marginTop = `${parseFloat(marginTop) + left}px`
    }
  })
}
