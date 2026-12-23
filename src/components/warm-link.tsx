'use client'
import Link from 'next/link'
import { useState, type ComponentProps } from 'react'

import { onPoint } from '@/lib/press'

/**
 * A link to one of the app's own pages that loads it once a mouse rests on
 * it, with what the page will read (`onWarm`). Nothing is read for a link
 * nobody points at, so a long list of them costs nothing.
 */
export function WarmLink({
  onWarm,
  ...props
}: Omit<ComponentProps<typeof Link>, 'prefetch'> & { onWarm?: () => void }) {
  const [warm, setWarm] = useState(false)
  return (
    <Link
      {...props}
      prefetch={warm}
      {...onPoint(() => {
        setWarm(true)
        onWarm?.()
      })}
    />
  )
}
