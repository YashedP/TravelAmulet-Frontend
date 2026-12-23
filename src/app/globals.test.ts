import { expect, test } from 'bun:test'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

test('reserves viewport scrollbar space without changing nested scrollers', async () => {
  const stylesheet = await readFile(
    resolve(process.cwd(), 'src/app/globals.css'),
    'utf8',
  )
  const htmlRule = stylesheet.match(/html\s*\{([^}]*)\}/)?.[1]

  expect(htmlRule).toBeDefined()
  expect(htmlRule).toContain('scrollbar-gutter: stable;')
  expect(htmlRule).not.toContain('both-edges')
  expect(stylesheet.match(/scrollbar-gutter:/g)).toHaveLength(1)

  const scrollLockRule = stylesheet.match(
    /html body\[data-scroll-locked\]\s*\{([^}]*)\}/,
  )?.[1]
  expect(scrollLockRule).toBeDefined()
  expect(scrollLockRule).toContain('margin-right: 0 !important;')
})
