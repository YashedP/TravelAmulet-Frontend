import { expect, test } from 'bun:test'

const tokens = await Bun.file('design/system/tokens.css').text()
const token = (name: string) =>
  new RegExp(`--ta-${name}: (#[0-9a-f]{6})`).exec(tokens)![1]!

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const part = parseInt(hex.slice(at, at + 2), 16) / 255
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (high! + 0.05) / (low! + 0.05)
}

test('words and numbers are readable on every colour they stand on', () => {
  const grounds = ['ground', 'panel', 'tint', 'mark']
  const heats = Array.from({ length: 9 }, (_, step) => `f${step}`)
  for (const name of [...grounds, ...heats])
    expect(contrast(token('ink'), token(name)), name).toBeGreaterThan(7)
})
