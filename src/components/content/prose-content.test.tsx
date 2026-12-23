import { afterEach, expect, test } from 'bun:test'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { ProseContent } from './prose-content'

const clipboardDescriptor = Object.getOwnPropertyDescriptor(
  navigator,
  'clipboard',
)
afterEach(() => {
  if (clipboardDescriptor)
    Object.defineProperty(navigator, 'clipboard', clipboardDescriptor)
  else Reflect.deleteProperty(navigator, 'clipboard')
})

test('wraps tables locally and uses shared copy control with success and failure feedback', async () => {
  let copied = ''
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: async (value: string) => {
        copied = value
      },
    },
  })
  const { container, rerender, unmount } = render(
    <ProseContent
      html={
        '<p><a href="/docs/api">API</a></p><pre><code>example\n</code></pre><table><tbody><tr><td>Value</td></tr></tbody></table>'
      }
    />,
  )
  expect(container.querySelectorAll('.tablewrap table').length).toBe(1)
  expect(container.querySelectorAll('.codeblock pre').length).toBe(1)
  expect(screen.getByRole('link', { name: 'API' }).getAttribute('href')).toBe(
    '/docs/api',
  )
  const button = screen.getByRole('button', { name: 'Copy code' })
  await act(async () => fireEvent.click(button))
  expect(copied).toBe('example\n')
  expect(button.textContent).toBe('Copied')
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: async () => {
        throw new Error('fixture')
      },
    },
  })
  await act(async () => fireEvent.click(button))
  expect(button.textContent).toBe('Failed')
  rerender(<ProseContent html="<p>Next document</p>" />)
  expect(container.querySelectorAll('.codeblock').length).toBe(0)
  expect(screen.queryByRole('button', { name: 'Copy code' })).toBeNull()
  unmount()
})
