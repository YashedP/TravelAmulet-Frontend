/**
 * Fails on a style value that belongs in design/system/tokens.css: a text size,
 * a weight, a corner, a space, a hex colour, or how long and how something
 * moves. Part of `bun run lint`; the policy is in
 * docs/design-lint.md.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const length = /\b\d*\.?\d+(px|rem|pt)\b/

const rules: { property: RegExp; raw: RegExp; use: string }[] = [
  { property: /^font(-size)?$/, raw: length, use: 'var(--ta-t-…)' },
  {
    property: /^font(-weight)?$/,
    raw: /^([1-9]00|bold|bolder|lighter)\b/,
    use: 'var(--ta-w-…)',
  },
  {
    property: /^border(-\w+-\w+)?-radius$/,
    raw: /\b\d*\.?\d+(px|rem|%)/,
    use: 'var(--ta-r-…)',
  },
  {
    property: /^(transition|animation)(-duration|-delay|-timing-function)?$/,
    raw: /(?<![\w-])(\d*\.?\d+m?s\b|(ease|steps|cubic-bezier|linear\()(?!\w))/,
    use: 'var(--ta-d-…) and var(--ta-e-…)',
  },
  {
    // drawn anew in each frame, words shake
    property: /^(scale|rotate)$/,
    raw: /\d/,
    use: 'opacity, or 4 px of translate',
  },
  {
    property: /./,
    raw: /#[0-9a-f]{3,8}\b/i,
    use: 'a colour of design/system/tokens.css',
  },
]

/** Under 4 px it is drawing (a marker's edge), not space between things. */
const space = {
  property: /^(margin|padding|(row-|column-)?gap)/,
  raw: /(?<![\w.])-?([4-9]|\d{2,})(\.\d+)?px\b/,
  use: 'var(--ta-s-…)',
}

/** The declarations of a stylesheet that should use a token. */
export function rawValues(css: string, spacing = false) {
  // comments go, their line breaks stay, so the line numbers are right
  const code = css.replace(/\/\*[^]*?\*\//g, (words) =>
    words.replace(/[^\n]/g, ' '),
  )
  return [...code.matchAll(/([-\w]+)\s*:\s*([^;{}]+)(?=[;}])/g)].flatMap(
    ({ 1: property = '', 2: value = '', index }) =>
      (spacing ? [...rules, space] : rules)
        .filter((rule) => rule.property.test(property) && rule.raw.test(value))
        .slice(0, 1)
        .map(({ use }) => ({
          line: code.slice(0, index).split('\n').length,
          text: `${property}: ${value.replace(/\s+/g, ' ').trim()}`,
          use,
        })),
  )
}

/** The same for what a script moves: src/lib/motion.ts holds its times. */
export function rawMotion(code: string) {
  return code.split('\n').flatMap((text, index) =>
    /\.animate\(.*\b\d{2,}\b|\bduration: \d|cubic-bezier\(|\banimate-|\btransition-|\bduration-\d/.test(
      text,
    )
      ? {
          line: index + 1,
          text: text.trim(),
          use: 'src/lib/motion.ts, or a rule of the stylesheet',
        }
      : [],
  )
}

if (import.meta.main) {
  const root = resolve(import.meta.dir, '..')
  const shared = 'src/styles/system'
  const files = [
    'design/system/components.css',
    ...readdirSync(resolve(root, shared))
      .filter((name) => name.endsWith('.css'))
      .map((name) => `${shared}/${name}`),
  ]
  // sign-in, the policies and the shared parts still have the boilerplate's own spaces
  const spaced = [
    'design/system/components.css',
    `${shared}/docs.css`,
    `${shared}/settings.css`,
  ]
  const scripts = readdirSync(resolve(root, 'src'), { recursive: true })
    .map((name) => `src/${name}`)
    .filter((name) => /\.tsx?$/.test(name) && name !== 'src/lib/motion.ts')
  let count = 0
  for (const file of [...files, ...scripts]) {
    const code = readFileSync(resolve(root, file), 'utf8')
    for (const { line, text, use } of file.endsWith('.css')
      ? rawValues(code, spaced.includes(file))
      : rawMotion(code)) {
      count++
      console.error(`${file}:${line}  ${text}  (use ${use})`)
    }
  }
  if (count > 0) process.exit(1)
  console.log('Design tokens check passed.')
}
