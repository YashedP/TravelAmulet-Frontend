import { describe, expect, test } from 'bun:test'

import {
  apiCredentialsViewState,
  apiCredentialsViewURL,
  hasAPIKeyFilters,
  isAPIKeyViewChanged,
} from './api-credentials-view-utils'

describe('API credential view state', () => {
  test('normalizes missing and invalid values to clean defaults', () => {
    const view = apiCredentialsViewState(
      new URLSearchParams(
        'availability=unknown&sort=unknown&direction=sideways&page_size=10',
      ),
    )

    expect(view).toEqual({
      search: '',
      availability: 'active',
      sort: 'created_at',
      direction: 'desc',
      pageSize: 25,
      cursor: '',
    })
    expect(hasAPIKeyFilters(view)).toBe(false)
    expect(isAPIKeyViewChanged(view)).toBe(false)
  })

  test('preserves supported filters, sorting, and cursor state', () => {
    const view = apiCredentialsViewState(
      new URLSearchParams(
        'q=worker&availability=expired&sort=name&direction=asc&page_size=50&cursor=next',
      ),
    )

    expect(view).toEqual({
      search: 'worker',
      availability: 'expired',
      sort: 'name',
      direction: 'asc',
      pageSize: 50,
      cursor: 'next',
    })
    expect(hasAPIKeyFilters(view)).toBe(true)
    expect(isAPIKeyViewChanged(view)).toBe(true)
  })

  test('another order or direction is a change, though not a filter', () => {
    for (const query of ['sort=name', 'direction=asc']) {
      const view = apiCredentialsViewState(new URLSearchParams(query))
      expect(hasAPIKeyFilters(view)).toBe(false)
      expect(isAPIKeyViewChanged(view)).toBe(true)
    }
    // the size of a page is set, and shown, at the foot of the list
    expect(
      isAPIKeyViewChanged(
        apiCredentialsViewState(new URLSearchParams('page_size=50')),
      ),
    ).toBe(false)
  })

  test('omits defaults and resets cursor in shareable URLs', () => {
    const url = apiCredentialsViewURL(
      '/settings',
      new URLSearchParams(
        'tab=api-credentials&q=old&availability=expired&cursor=old',
      ),
      {
        search: '',
        availability: 'active',
        sort: 'created_at',
        direction: 'desc',
        pageSize: 25,
        cursor: '',
      },
    )

    expect(url).toBe('/settings?tab=api-credentials')
  })
})
