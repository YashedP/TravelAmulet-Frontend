import type { ReactNode } from 'react'

import { LegalNavigation } from '@/components/content/legal-navigation'
import { Shell } from '@/components/travel/shell'

export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <Shell>
      <div className="pg-legal">
        <div className="legal">
          <LegalNavigation />
          {children}
        </div>
      </div>
    </Shell>
  )
}
