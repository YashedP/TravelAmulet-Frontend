'use client'
import { DocsError } from '@/components/content/docs-page-states'
export default function Error({ retry }: { retry: () => void }) {
  return <DocsError retry={retry} />
}
