// Public documentation and legal content for the e2e run.
//
// Docs and legal pages are rendered on the frontend server, which fetches
// their content from the API origin; Playwright's page routes cannot reach a
// server-side fetch, so this stands in for the API's public content
// endpoints (`/v1/content/*`) and token-isolated retry controls. It serves
// no session, account or goal
// data: every authenticated request still goes through the browser mocks in
// `authenticated-app.fixture.ts`.
import { createServer } from 'node:http'

const port = Number(process.env.PLAYWRIGHT_CONTENT_PORT ?? 8090)

const pages = [
  {
    title: 'Introduction',
    slug: 'introduction',
    path: 'introduction',
    order: 1,
    description: 'Create trips and track practice.',
    html_content: [
      '<p>Trips record progress through one hundred repetitions.</p>',
      '<h2 id="lifecycle">Lifecycle</h2>',
      ...paragraphs(
        'A goal starts active and is completed after one hundred repetitions.',
      ),
      '<h2 id="progress">Progress</h2>',
      ...paragraphs('Record a repetition and an optional note.'),
      '<h2 id="api-keys">API keys</h2>',
      ...paragraphs(
        'API keys grant explicit permissions to trusted integrations.',
      ),
    ].join(''),
    headings: [
      { id: 'lifecycle', text: 'Lifecycle', level: 2 },
      { id: 'progress', text: 'Progress', level: 2 },
      { id: 'api-keys', text: 'API keys', level: 2 },
    ],
  },
  {
    title: 'Getting Started',
    slug: 'getting-started',
    path: 'getting-started',
    order: 2,
    description: 'Create an API key and your first goal.',
    html_content: [
      '<p>Create a goal from the app, or from a trusted server.</p>',
      '<h2 id="create-a-key">Create a key</h2>',
      ...paragraphs('Open Settings, then API keys, then Create API key.'),
      '<h2 id="send-a-request">Send a request</h2>',
      '<pre><code>curl -X POST https://api.example.com/v1/trips \\\n  -H "Authorization: Bearer $EXAMPLE_API_KEY"</code></pre>',
      ...paragraphs('The response holds the goal and its progress.'),
      '<h3 id="progress-to-expect">Progress to expect</h3>',
      ...paragraphs('A 201 holds the created goal.'),
      '<h2 id="next-steps">Next steps</h2>',
      ...paragraphs('Read about trips and security.'),
    ].join(''),
    headings: [
      { id: 'create-a-key', text: 'Create a key', level: 2 },
      { id: 'send-a-request', text: 'Send a request', level: 2 },
      { id: 'progress-to-expect', text: 'Progress to expect', level: 3 },
      { id: 'next-steps', text: 'Next steps', level: 2 },
    ],
  },
]

const tree = {
  title: 'Documentation',
  slug: '',
  path: '',
  order: 0,
  description: 'Example documentation',
  children: pages.map(({ title, slug, path, order, description }) => ({
    title,
    slug,
    path,
    order,
    description,
  })),
}

const legal: Record<string, { title: string; text: string }> = {
  terms: {
    title: 'Terms of Service',
    text: 'These terms govern your use of this app.',
  },
  privacy: {
    title: 'Privacy Policy',
    text: 'This app stores your trips and progress.',
  },
  cookies: {
    title: 'Cookie Policy',
    text: 'This app uses one session cookie on its API host.',
  },
}

function paragraphs(text: string) {
  return Array.from({ length: 6 }, () => `<p>${text}</p>`)
}

function docs(path: string) {
  const index = path ? pages.findIndex((page) => page.path === path) : 0
  if (index < 0) return undefined
  return {
    tree,
    page: pages[index],
    prev_page: pages[index - 1],
    next_page: pages[index + 1],
  }
}

// Each retry scenario is addressed by its test's unique token. Tests remove
// their scenario in finally; no page shares another page's mock state.
const retryFailures = new Set<string>()

createServer((request, response) => {
  const url = new URL(request.url ?? '/', `http://127.0.0.1:${port}`)
  const controlPrefix = '/__e2e/content-failures/'
  if (url.pathname.startsWith(controlPrefix)) {
    const token = url.pathname.slice(controlPrefix.length)
    if (request.method === 'PUT') retryFailures.add(token)
    else if (request.method === 'DELETE') retryFailures.delete(token)
    else {
      response.writeHead(405)
      response.end()
      return
    }
    response.writeHead(204)
    response.end()
    return
  }
  const retryPrefix = '/v1/content/docs/e2e-retry/'
  if (url.pathname.startsWith(retryPrefix)) {
    const scenario = url.pathname.slice(retryPrefix.length)
    const token = scenario.replace(/\/start$/, '')
    if (scenario.endsWith('/start')) {
      const introduction = docs('introduction')!
      response.writeHead(200, { 'content-type': 'application/json' })
      response.end(
        JSON.stringify({
          ...introduction,
          next_page: {
            ...introduction.next_page,
            slug: `e2e-retry/${token}`,
            path: `e2e-retry/${token}`,
          },
        }),
      )
      return
    }
    const failed = retryFailures.has(token)
    response.writeHead(failed ? 503 : 200, {
      'content-type': failed ? 'application/problem+json' : 'application/json',
    })
    response.end(
      JSON.stringify(
        failed
          ? {
              type: 'about:blank',
              title: 'Service Unavailable',
              status: 503,
              detail: 'Example content service is unavailable.',
              code: 'content_unavailable',
            }
          : docs('getting-started'),
      ),
    )
    return
  }
  let body: unknown
  if (request.method === 'GET' && url.pathname === '/v1/content/docs')
    body = docs('')
  else if (
    request.method === 'GET' &&
    url.pathname.startsWith('/v1/content/docs/')
  )
    body = docs(
      decodeURIComponent(url.pathname.slice('/v1/content/docs/'.length)),
    )
  else if (
    request.method === 'GET' &&
    url.pathname.startsWith('/v1/content/legal/')
  ) {
    const slug = url.pathname.slice('/v1/content/legal/'.length)
    const page = legal[slug]
    if (page)
      body = {
        title: page.title,
        slug,
        html_content: `<h2 id="summary">Summary</h2><p>${page.text}</p>`,
        last_updated: '2026-07-01',
      }
  } else if (url.pathname === '/health') body = { status: 'ok' }

  if (body === undefined) {
    response.writeHead(404, { 'content-type': 'application/problem+json' })
    response.end(
      JSON.stringify({
        type: 'about:blank',
        title: 'Not Found',
        status: 404,
        detail: 'The requested resource was not found.',
        code: url.pathname.startsWith('/v1/content/legal/')
          ? 'legal_page_not_found'
          : url.pathname.startsWith('/v1/content/docs/')
            ? 'docs_page_not_found'
            : 'not_found',
      }),
    )
    return
  }
  response.writeHead(200, { 'content-type': 'application/json' })
  response.end(JSON.stringify(body))
}).listen(port, '127.0.0.1')
