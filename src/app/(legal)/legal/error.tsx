'use client'
import { LegalError } from '@/components/content/legal-page-states'
export default function Error({ retry }: { retry: () => void }) {
  return <LegalError retry={retry} />
}
