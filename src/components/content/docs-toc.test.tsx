import { expect, test } from 'bun:test'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { DocsToc } from './docs-toc'

test('draws nothing without headings', () => {
  const { container } = render(<DocsToc headings={[]} />)
  expect(container.innerHTML).toBe('')
})

test('follows the moving reading line and keeps a chosen section until user scrolling', () => {
  let scroll = 0
  const originalHeight = Object.getOwnPropertyDescriptor(window, 'innerHeight')
  const originalScroll = Object.getOwnPropertyDescriptor(window, 'scrollY')
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    value: 800,
  })
  Object.defineProperty(window, 'scrollY', {
    configurable: true,
    get: () => scroll,
  })
  Object.defineProperty(document.documentElement, 'scrollHeight', {
    configurable: true,
    value: 1800,
  })
  const section = (id: string, position: number) => {
    const element = document.createElement('h2')
    element.id = id
    element.getBoundingClientRect = () =>
      ({ top: position - scroll }) as DOMRect
    element.scrollIntoView = () => {}
    document.body.append(element)
    return element
  }
  const elements = [
    section('first', 80),
    section('middle', 700),
    section('last', 1600),
  ]
  try {
    render(
      <DocsToc
        headings={[
          { id: 'first', text: 'First', level: 2 },
          { id: 'middle', text: 'Middle', level: 3 },
          { id: 'last', text: 'Last', level: 2 },
        ]}
      />,
    )
    const first = screen.getByRole('link', { name: 'First' }),
      middle = screen.getByRole('link', { name: 'Middle' }),
      last = screen.getByRole('link', { name: 'Last' })
    expect(first.getAttribute('aria-current')).toBe('location')
    act(() => {
      scroll = 1000
      fireEvent.scroll(window)
    })
    expect(last.getAttribute('aria-current')).toBe('location')
    fireEvent.click(middle)
    expect(middle.getAttribute('aria-current')).toBe('location')
    expect(window.location.hash).toBe('#middle')
    act(() => fireEvent.scroll(window))
    expect(middle.getAttribute('aria-current')).toBe('location')
    act(() => {
      fireEvent.keyDown(window, { key: 'ArrowUp' })
      scroll = 0
      fireEvent.scroll(window)
    })
    expect(first.getAttribute('aria-current')).toBe('location')
  } finally {
    elements.forEach((element) => element.remove())
    delete (document.documentElement as unknown as Record<string, unknown>)
      .scrollHeight
    if (originalHeight)
      Object.defineProperty(window, 'innerHeight', originalHeight)
    else Reflect.deleteProperty(window, 'innerHeight')
    if (originalScroll) Object.defineProperty(window, 'scrollY', originalScroll)
    else Reflect.deleteProperty(window, 'scrollY')
  }
})
