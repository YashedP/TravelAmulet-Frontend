import type { ReactNode } from 'react'
import { MarketingShell } from '@/components/marketing/marketing-shell'
import { LegalNavigation } from '@/components/content/legal-navigation'

export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <MarketingShell>
      <main className="psheet pg-legal">
        <div className="page">
          <div className="legal">
            <LegalNavigation />
            {children}
          </div>
        </div>
      </main>
    </MarketingShell>
  )
}
