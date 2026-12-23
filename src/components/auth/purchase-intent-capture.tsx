'use client'

import { useSearchParams } from 'next/navigation'
import { useEffect } from 'react'

import {
  purchaseSelectionFromSearchParams,
  writePurchaseIntent,
} from '@/lib/auth/purchase-intent'

export function PurchaseIntentCapture() {
  const searchParams = useSearchParams()
  const plan = searchParams.get('plan')
  const interval = searchParams.get('interval')

  useEffect(() => {
    const selection = purchaseSelectionFromSearchParams(searchParams)

    if (selection) {
      writePurchaseIntent(selection)
    }
  }, [interval, plan, searchParams])

  return null
}
