/**
 * Fails on a style value that belongs in design/system/tokens.css: a text size,
 * a weight, a corner or a hex colour. Part of `bun run lint`; the policy is in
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
    property: /./,
    raw: /#[0-9a-f]{3,8}\b/i,
    use: 'a colour of design/system/tokens.css',
  },
]

/** The declarations of a stylesheet that should use a token. */
export function rawValues(css: string) {
  // comments go, their line breaks stay, so the line numbers are right
  const code = css.replace(/\/\*[^]*?\*\//g, (words) =>
    words.replace(/[^\n]/g, ' '),
  )
  return [...code.matchAll(/([-\w]+)\s*:\s*([^;{}]+)(?=[;}])/g)].flatMap(
    ({ 1: property = '', 2: value = '', index }) =>
      rules
        .filter((rule) => rule.property.test(property) && rule.raw.test(value))
        .slice(0, 1)
        .map(({ use }) => ({
          line: code.slice(0, index).split('\n').length,
          text: `${property}: ${value.replace(/\s+/g, ' ').trim()}`,
          use,
        })),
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
  let count = 0
  for (const file of files)
    for (const { line, text, use } of rawValues(
      readFileSync(resolve(root, file), 'utf8'),
    )) {
      count++
      console.error(`${file}:${line}  ${text}  (use ${use})`)
    }
  if (count > 0) process.exit(1)
  console.log('Design tokens check passed.')
}
