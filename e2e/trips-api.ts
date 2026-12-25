import type { Page } from '@playwright/test'

import { allAnswers } from '../src/fixtures/travel'
import { apiAnswer, apiTrips } from '../src/fixtures/travel/api-example'
import type { ApiTripSummary } from '../src/lib/api/travel-types'

import { appOrigin } from './authenticated-app.fixture'
import { apiOrigin, corsHeaders } from './helpers'

/** Saved trips for one page, as the API keeps them. */
export async function mockTrips(page: Page, start = apiTrips()) {
  let trips = start
  const removed = new Map<string, ApiTripSummary>()
  const calls: string[] = []
  await page.route(`${apiOrigin}/v1/trips**`, async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const [, , , id, action] = url.pathname.split('/')
    const method = request.method()
    calls.push(`${method} ${url.pathname}`)
    const headers = {
      ...corsHeaders(appOrigin),
      'access-control-allow-headers': 'content-type, x-csrf-token',
      'access-control-allow-methods': 'GET, POST, PATCH, DELETE',
    }
    const reply = (status: number, json?: unknown) =>
      route.fulfill({
        status,
        headers: {
          ...headers,
          'content-type':
            status < 400 ? 'application/json' : 'application/problem+json',
        },
        body: json === undefined ? '' : JSON.stringify(json),
      })
    const problem = (status: number, code: string) =>
      reply(status, { type: 'about:blank', title: code, status, code })
    if (method === 'OPTIONS') return reply(204)
    if (method !== 'GET' && request.headers()['x-csrf-token'] === undefined)
      return problem(403, 'invalid_csrf_token')
    const trip = trips.find((item) => item.id === id)
    if (method === 'GET' && !id)
      return reply(200, { items: trips, next_cursor: null })
    if (method === 'POST' && !id) {
      const answerId = (request.postDataJSON() as { answer_id: string })
        .answer_id
      // a search that found places, from e2e/travel-api.ts
      if (answerId === 'ans_searched') return problem(409, 'answer_not_written')
      const answer = allAnswers
        .map(apiAnswer)
        .find((item) => item.id === answerId)
      if (!answer) return problem(404, 'answer_not_found')
      const known = trips.find((item) => item.answer_id === answerId)
      if (known) return reply(200, known)
      if (trips.length >= 100) return problem(409, 'trip_limit_reached')
      const saved: ApiTripSummary = {
        ...start[0]!,
        id: `trip-${answerId}`,
        name: null,
        answer_id: answerId,
        question: answer.question,
        saved_at: '2026-12-23T15:00:00Z',
      }
      trips = [saved, ...trips]
      return reply(201, saved)
    }
    if (method === 'POST' && action === 'restore') {
      const back = removed.get(id!)
      if (!back) return problem(404, 'trip_not_found')
      removed.delete(back.id)
      trips = [back, ...trips].toSorted((a, b) =>
        b.saved_at.localeCompare(a.saved_at),
      )
      return reply(200, back)
    }
    if (!trip) return problem(404, 'trip_not_found')
    if (method === 'DELETE') {
      removed.set(trip.id, trip)
      trips = trips.filter((item) => item !== trip)
      return reply(204)
    }
    if (method === 'PATCH') {
      const { name } = request.postDataJSON() as { name: string | null }
      const renamed = { ...trip, name }
      trips = trips.map((item) => (item === trip ? renamed : item))
      return reply(200, renamed)
    }
    return reply(200, {
      id: trip.id,
      name: trip.name,
      saved_at: trip.saved_at,
      answer: allAnswers
        .map(apiAnswer)
        .find((item) => item.id === trip.answer_id),
    })
  })
  return calls
}
