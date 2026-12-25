import { expect, test } from 'bun:test'

import { rawMotion, rawValues } from './verify-design-tokens'

const found = (css: string) => rawValues(css).map(({ text }) => text)

test('finds sizes, weights, corners and colours that are not tokens', () => {
  expect(
    found(`.a {
      font-size: 14px;
      font: 650 1rem / 1.5 var(--ta-face);
      font-weight: 500;
      border-radius: 0 7px 7px 0;
      background: linear-gradient(#fff, transparent)
    }`),
  ).toEqual([
    'font-size: 14px',
    'font: 650 1rem / 1.5 var(--ta-face)',
    'font-weight: 500',
    'border-radius: 0 7px 7px 0',
    'background: linear-gradient(#fff, transparent)',
  ])
})

test('leaves tokens, layout and comments alone, and names the line', () => {
  expect(
    found(`/* was 14px, #fff */
    a:hover {
      font: var(--ta-w-text) var(--ta-t-body) / 1.5 var(--ta-face);
      font-size: 0.86em;
      border-radius: 0;
      width: 478px;
    }`),
  ).toEqual([])
  expect(rawValues('/* two\nlines */\n.a {\n  color: #123;\n}')[0]?.line).toBe(
    4,
  )
})

test('finds spaces that are not on the scale, where it is asked to', () => {
  const css = `.a {
    margin: 0 -20px;
    gap: 7px var(--ta-s-16);
    padding-block: 1px;
    margin-top: calc(-1 * var(--ta-s-8));
    margin-left: 0.6em;
  }`
  expect(rawValues(css, true).map(({ text }) => text)).toEqual([
    'margin: 0 -20px',
    'gap: 7px var(--ta-s-16)',
  ])
  expect(rawValues(css)).toEqual([])
})

test('finds times and curves that are not tokens, and scaled words', () => {
  expect(
    found(`.a {
      transition: opacity 0.2s var(--ta-e-arrive);
      animation: in var(--ta-d-quick) ease-out both;
      animation-delay: 90ms;
      scale: 0.96;
      transition: transform var(--ta-d-move) var(--ta-e-move);
      animation: ta-gone var(--ta-d-quick) var(--ta-e-leave) reverse;
      transition: none
    }`),
  ).toEqual([
    'transition: opacity 0.2s var(--ta-e-arrive)',
    'animation: in var(--ta-d-quick) ease-out both',
    'animation-delay: 90ms',
    'scale: 0.96',
  ])
  expect(
    rawMotion(
      `row.animate(frames, { duration: 420 })\nrow.animate(frames, move)\n<p className="animate-spin" />`,
    ).map(({ line }) => line),
  ).toEqual([1, 3])
})
