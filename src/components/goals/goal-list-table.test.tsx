import { expect, mock, test } from 'bun:test'
import { fireEvent, render, screen, within } from '@testing-library/react'

import type { Goal } from '@/lib/api/types'

import { GoalListTable } from './goal-list-table'

const goal: Goal = {
  id: 'goal-1',
  user_id: 'user-1',
  title: 'Practice drawing',
  description: 'Draw a tree',
  status: 'active',
  current_step: 42,
  created_at: '2026-07-01T12:00:00Z',
  updated_at: '2026-07-02T12:00:00Z',
}

test('table sort controls preserve the API sort choices and expose the active direction', () => {
  const onSort = mock()
  const { rerender } = render(
    <GoalListTable goals={[goal]} sort="recent" onSort={onSort} />,
  )
  const table = screen.getByRole('table', { name: 'Law of 100' })
  expect(
    within(table)
      .getByRole('columnheader', { name: /Updated/ })
      .getAttribute('aria-sort'),
  ).toBe('descending')
  fireEvent.click(within(table).getByRole('button', { name: 'Title' }))
  expect(onSort).toHaveBeenLastCalledWith('title')
  fireEvent.click(within(table).getByRole('button', { name: 'Progress' }))
  expect(onSort).toHaveBeenLastCalledWith('progress')
  fireEvent.click(within(table).getByRole('button', { name: 'Updated' }))
  expect(onSort).toHaveBeenLastCalledWith('recent')
  rerender(<GoalListTable goals={[goal]} sort="title" onSort={onSort} />)
  expect(
    within(table)
      .getByRole('columnheader', { name: /Title/ })
      .getAttribute('aria-sort'),
  ).toBe('ascending')
  expect(
    within(table).getByRole('link', { name: goal.title }).getAttribute('href'),
  ).toBe('/app/goals/goal-1')
})

test('column widths can be changed from the keyboard, persist across remounts, and reset on double click', () => {
  const { unmount } = render(
    <GoalListTable goals={[goal]} sort="recent" onSort={() => {}} />,
  )
  const handle = screen.getByRole('separator', { name: 'Resize Progress' })
  const header = handle.parentElement!
  header.getBoundingClientRect = () => ({ width: 180 }) as DOMRect
  fireEvent.keyDown(handle, { key: 'ArrowRight' })
  expect(
    screen.getByRole('table').style.getPropertyValue('--goal-progress'),
  ).toBe('196px')
  unmount()
  render(<GoalListTable goals={[goal]} sort="recent" onSort={() => {}} />)
  expect(
    screen.getByRole('table').style.getPropertyValue('--goal-progress'),
  ).toBe('196px')
  fireEvent.doubleClick(
    screen.getByRole('separator', { name: 'Resize Progress' }),
  )
  expect(
    screen.getByRole('table').style.getPropertyValue('--goal-progress'),
  ).toBe('180px')
})

test('progress shows bounded counts and state independently of the progress bar length', () => {
  const { rerender } = render(
    <GoalListTable goals={[goal]} sort="recent" onSort={() => {}} />,
  )
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe(
    '42',
  )
  expect(screen.getByText('42/100')).toBeTruthy()
  expect(screen.getByText('Active')).toBeTruthy()
  rerender(
    <GoalListTable
      goals={[{ ...goal, current_step: 105, status: 'completed' }]}
      sort="recent"
      onSort={() => {}}
    />,
  )
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe(
    '100',
  )
  expect(screen.getByText('100/100')).toBeTruthy()
  expect(screen.getByText('Completed')).toBeTruthy()
  rerender(
    <GoalListTable
      goals={[{ ...goal, current_step: -5 }]}
      sort="recent"
      onSort={() => {}}
    />,
  )
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe(
    '0',
  )
  expect(screen.getByText('0/100')).toBeTruthy()
})

test('first load keeps the table headings and data column structure', () => {
  render(<GoalListTable goals={[]} sort="recent" onSort={() => {}} pending />)
  const table = screen.getByRole('table')
  expect(table.getAttribute('aria-busy')).toBe('true')
  expect(within(table).getAllByRole('columnheader')).toHaveLength(4)
  expect(within(table).getAllByRole('row')).toHaveLength(4)
  expect(within(table).queryByRole('link')).toBeNull()
})
