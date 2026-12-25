import { expect, test } from 'bun:test'

import { move, quick } from './motion'

test('a script moves things as the stylesheet does', async () => {
  const css = await Bun.file('design/system/tokens.css').text()
  const token = (name: string) =>
    css.match(new RegExp(`--ta-${name}: ([^;]+);`))?.[1]
  expect(`${quick}ms`).toBe(token('d-quick')!)
  expect(`${move.duration}ms`).toBe(token('d-move')!)
  expect(move.easing).toBe(token('e-move')!)
})
