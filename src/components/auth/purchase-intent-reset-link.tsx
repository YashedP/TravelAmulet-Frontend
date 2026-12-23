'use client'

import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ElementRef,
  type MouseEvent,
} from 'react'

import { SessionBoundaryLink } from '@/components/session-boundary-link'
import { clearPurchaseIntent } from '@/lib/auth/purchase-intent'

type PurchaseIntentResetLinkProps = ComponentPropsWithoutRef<
  typeof SessionBoundaryLink
>

export const PurchaseIntentResetLink = forwardRef<
  ElementRef<typeof SessionBoundaryLink>,
  PurchaseIntentResetLinkProps
>(function PurchaseIntentResetLink({ onClick, ...props }, ref) {
  return (
    <SessionBoundaryLink
      ref={ref}
      {...props}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        clearPurchaseIntent()
        onClick?.(event)
      }}
    />
  )
})
