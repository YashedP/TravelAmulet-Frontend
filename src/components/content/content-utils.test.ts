import { expect, test } from 'bun:test'
import { docPageChildren, docsPageHref, splitLegalHtml } from './content-utils'

test('preserves policy HTML verbatim while grouping h2 sections', () => {
  const intro = '<p>Intro <a href="/docs">docs</a>.</p>\n'
  const first = '<h2 id="one">One <em>heading</em></h2>'
  const body = '\n<p>First.</p><ul><li>Item</li></ul>\n'
  const second = '<h2>Two</h2>'
  const end = '<p>Last.</p>'
  expect(splitLegalHtml(intro + first + body + second + end)).toEqual({
    introduction: intro,
    sections: [
      { heading: first, body },
      { heading: second, body: end },
    ],
  })
  expect(splitLegalHtml(intro)).toEqual({ introduction: intro, sections: [] })
  expect(splitLegalHtml('')).toEqual({ introduction: '', sections: [] })
})

test('retains root and nested docs destinations and missing children', () => {
  expect(docsPageHref({ slug: '' })).toBe('/docs')
  expect(docsPageHref({ slug: 'api/api-keys' })).toBe('/docs/api/api-keys')
  expect(
    docPageChildren({
      title: 'API',
      slug: 'api',
      path: 'api',
      order: 1,
      description: '',
    }),
  ).toEqual([])
})
