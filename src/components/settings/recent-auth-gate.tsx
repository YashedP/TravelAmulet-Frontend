'use client'
import { KeyRound } from 'lucide-react'

import { Button } from '@/components/ui/button'

type RecentAuthGateProps = {
  title?: string
  description?: string
  onConfirm: () => void
}

export function RecentAuthGate({
  title = 'Confirm it is you',
  description = 'Confirm your identity before managing sensitive account settings.',
  onConfirm,
}: RecentAuthGateProps) {
  return (
    <div className="gate">
      <span className="gi">
        <KeyRound aria-hidden="true" />
      </span>
      <div>
        <h3>{title}</h3>
        <p className="small">{description}</p>
      </div>
      <Button type="button" size="sm" variant="secondary" onClick={onConfirm}>
        Confirm identity
      </Button>
    </div>
  )
}
