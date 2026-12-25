'use client'
import { KeyRound } from 'lucide-react'

import { Button } from '@/components/ui/button'

type RecentAuthGateProps = {
  title?: string
  description?: string
  onConfirm: () => void
}

export function RecentAuthGate({
  title = 'Confirm that it is you',
  description = 'These settings need a recent sign-in.',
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
        Confirm that it is you
      </Button>
    </div>
  )
}
