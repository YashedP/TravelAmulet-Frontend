'use client'

import { ChevronDown, ChevronUp, ChevronsUpDown } from 'lucide-react'
import { useCallback, useRef } from 'react'

import { WarmLink } from '@/components/warm-link'
import { Skeleton } from '@/components/ui/skeleton'
import { frontendPaths } from '@/config/paths'
import type { Goal, GoalSort } from '@/lib/api/types'

import { GoalProgress } from './goal-progress'
import { GoalRowState } from './goal-status-badge'

const goalDateFormatter = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})
const columns = [
  { key: 'name', label: 'Title', sort: 'title' },
  { key: 'progress', label: 'Progress', sort: 'progress', width: 180 },
  { key: 'state', label: 'State', width: 130 },
  { key: 'updated', label: 'Updated', sort: 'recent', width: 160 },
] as const

type GoalColumn = (typeof columns)[number]
type ColumnKey = GoalColumn['key']
// The widths belong to this session and stay in memory, as in automations.html.
const widths: Partial<Record<ColumnKey, number>> = {}

function paintColumns(table: HTMLTableElement | null) {
  if (!table) return
  for (const column of columns) {
    const width =
      widths[column.key] ?? ('width' in column ? column.width : undefined)
    table.style.setProperty(
      `--goal-${column.key}`,
      width ? `${width}px` : 'minmax(200px, 1fr)',
    )
  }
  table.style.setProperty('--goal-fill', widths.name ? 'minmax(0, 1fr)' : '0px')
  const headers = table.querySelectorAll('th')
  for (const [index, column] of columns.entries()) {
    const header = headers[index]
    const width =
      widths[column.key] ??
      (header?.getBoundingClientRect().width ||
        ('width' in column ? column.width : 200))
    const handle = header?.querySelector('[role="separator"]')
    handle?.setAttribute('aria-valuenow', String(Math.round(width)))
    handle?.setAttribute(
      'aria-valuemax',
      String(Math.max(900, Math.round(width))),
    )
  }
}

export function GoalListTable({
  goals,
  sort,
  onSort,
  onWarm,
  pending = false,
}: {
  goals: Goal[]
  sort: GoalSort
  onSort: (sort: GoalSort) => void
  /** Reads a goal ahead once the mouse rests on its row. */
  onWarm?: (id: string) => void
  pending?: boolean
}) {
  const table = useRef<HTMLTableElement | null>(null)
  const ref = useCallback((node: HTMLTableElement | null) => {
    table.current = node
    paintColumns(node)
  }, [])
  function resize(key: ColumnKey, width?: number) {
    if (width === undefined) delete widths[key]
    else widths[key] = Math.round(Math.max(80, Math.min(900, width)))
    paintColumns(table.current)
  }
  return (
    <div className="scroll">
      <table
        ref={ref}
        className="list goal-list"
        aria-label="Law of 100"
        aria-busy={pending || undefined}
      >
        <thead>
          <tr className="row hd">
            {columns.map((column) => (
              <GoalListHead
                key={column.key}
                column={column}
                sort={sort}
                onSort={onSort}
                onResize={resize}
              />
            ))}
          </tr>
        </thead>
        <tbody>
          {pending
            ? Array.from({ length: 3 }, (_, index) => (
                <tr key={index} className="row">
                  <td className="goal-name">
                    <span className="goal-name-skeleton">
                      <Skeleton />
                    </span>
                  </td>
                  <td className="goal-value">
                    <span className="goal-progress-skeleton">
                      <Skeleton />
                    </span>
                  </td>
                  <td className="goal-state" />
                  <td className="goal-updated">
                    <span className="goal-date-skeleton">
                      <Skeleton />
                    </span>
                  </td>
                </tr>
              ))
            : goals.map((goal) => (
                <tr key={goal.id} className="row">
                  <td className="goal-name c-name">
                    <WarmLink
                      href={frontendPaths.appGoal(goal.id)}
                      onWarm={() => onWarm?.(goal.id)}
                    >
                      {goal.title}
                    </WarmLink>
                    <span className="goal-description small">
                      {goal.description || 'No description'}
                    </span>
                  </td>
                  <td className="goal-value">
                    <GoalProgress goal={goal} />
                  </td>
                  <td className="goal-state">
                    <GoalRowState status={goal.status} />
                  </td>
                  <td className="goal-updated small">
                    {goalDateFormatter.format(new Date(goal.updated_at))}
                  </td>
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  )
}

function GoalListHead({
  column,
  sort,
  onSort,
  onResize,
}: {
  column: GoalColumn
  sort: GoalSort
  onSort: (sort: GoalSort) => void
  onResize: (key: ColumnKey, width?: number) => void
}) {
  const drag = useRef<{ x: number; width: number } | null>(null)
  const columnSort = 'sort' in column ? column.sort : undefined
  const active = sort === columnSort
  const direction = sort === 'title' ? 'ascending' : 'descending'
  return (
    <th scope="col" aria-sort={active ? direction : undefined}>
      {columnSort ? (
        <button
          type="button"
          className="sort"
          data-active={active || undefined}
          onClick={() => onSort(columnSort)}
        >
          {column.label}
          {active ? (
            direction === 'ascending' ? (
              <ChevronUp />
            ) : (
              <ChevronDown />
            )
          ) : (
            <ChevronsUpDown />
          )}
        </button>
      ) : (
        column.label
      )}
      <span
        className="rz"
        role="separator"
        aria-orientation="vertical"
        aria-label={`Resize ${column.label}`}
        aria-valuemin={80}
        aria-valuemax={900}
        tabIndex={0}
        onPointerDown={(event) => {
          if (event.button !== 0) return
          event.preventDefault()
          drag.current = {
            x: event.clientX,
            width:
              event.currentTarget.parentElement!.getBoundingClientRect().width,
          }
          event.currentTarget.setPointerCapture(event.pointerId)
          event.currentTarget.classList.add('on')
        }}
        onPointerMove={(event) => {
          if (drag.current)
            onResize(
              column.key,
              drag.current.width + event.clientX - drag.current.x,
            )
        }}
        onPointerUp={(event) => {
          drag.current = null
          event.currentTarget.classList.remove('on')
        }}
        onPointerCancel={(event) => {
          drag.current = null
          event.currentTarget.classList.remove('on')
        }}
        onDoubleClick={() => onResize(column.key)}
        onKeyDown={(event) => {
          if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
          event.preventDefault()
          onResize(
            column.key,
            event.currentTarget.parentElement!.getBoundingClientRect().width +
              (event.key === 'ArrowRight' ? 16 : -16),
          )
        }}
      />
    </th>
  )
}
