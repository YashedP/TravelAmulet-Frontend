import type { ReactNode } from 'react'

import { Shell } from '@/components/travel/shell'

/** Route states stand in the site's own frame, as the page they stand for will. */
export function RouteFrame({ children }: { children: ReactNode }) {
  return <Shell>{children}</Shell>
}
