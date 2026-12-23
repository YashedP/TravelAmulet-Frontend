import { GlobalRegistrator } from '@happy-dom/global-registrator'

// API mocks construct absolute Requests and must not depend on local .env files.
process.env.NEXT_PUBLIC_APP_URL = 'http://127.0.0.1:3100'
process.env.NEXT_PUBLIC_API_BASE_URL = 'http://127.0.0.1:8090'

GlobalRegistrator.register()

const { afterEach } = await import('bun:test')
const { cleanup } = await import('@testing-library/react')

afterEach(() => {
  cleanup()
})
