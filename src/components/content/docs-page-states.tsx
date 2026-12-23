'use client'

import { ArrowLeft, TriangleAlert } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'

export function DocsLoading() {
  return (
    <div className="dgrid">
      <div aria-label="Loading public page" aria-busy="true">
        <div className="skel-head">
          <span className="skel-title">
            <Skeleton />
          </span>
          <span className="skel-description">
            <Skeleton />
          </span>
        </div>
        <div className="skel-body">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span key={i} className={i === 5 ? 'skel-short' : undefined}>
              <Skeleton />
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

export function DocsError({ retry }: { retry: () => void }) {
  return (
    <div className="dgrid">
      <div className="blk">
        <EmptyState
          icon={<TriangleAlert aria-hidden="true" />}
          title="This page could not load"
          description="Refresh the page or try again in a moment."
        >
          <Button onClick={retry}>Try again</Button>
        </EmptyState>
      </div>
    </div>
  )
}

export function DocsNotFound() {
  return (
    <div className="dgrid">
      <div className="blk">
        <EmptyState
          icon={
            <>
              <TriangleAlert aria-hidden="true" />
              <span className="small">404</span>
            </>
          }
          title="Page Not Found"
          description="The page you are looking for does not exist."
        >
          <Button asChild>
            <Link href="/">
              <ArrowLeft aria-hidden="true" />
              Back to Home
            </Link>
          </Button>
        </EmptyState>
      </div>
    </div>
  )
}
