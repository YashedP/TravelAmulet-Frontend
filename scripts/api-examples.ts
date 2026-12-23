/** Writes the examples in docs/api-needs.md from the sample data. */
import { docExamples } from '../src/fixtures/travel/api-example'

const path = 'docs/api-needs.md'
let doc = await Bun.file(path).text()
for (const [name, block] of Object.entries(docExamples())) {
  const open = `<!-- example:${name} -->`
  const close = '<!-- /example -->'
  const from = doc.indexOf(open)
  const to = doc.indexOf(close, from)
  if (from < 0 || to < 0) throw new Error(`No place for example ${name}`)
  doc = `${doc.slice(0, from)}${open}\n\n${block}\n\n${doc.slice(to)}`
}
await Bun.write(path, doc)
