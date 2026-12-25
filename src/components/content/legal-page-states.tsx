'use client'

import { ArrowLeft, TriangleAlert } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'

export function LegalLoading() {
  return (
    <div className="doc" aria-label="Loading public page" aria-busy="true">
      <div className="skel-head">
        <span className="skel-title">
          <Skeleton />
        </span>
        <span className="skel-date">
          <Skeleton />
        </span>
      </div>
      <span className="skel-intro">
        <Skeleton />
      </span>
      <div className="blk">
        <div className="skel-rows">
          {[0, 1, 2, 3].map((i) => (
            <div key={i}>
              <span>
                <span className="skel-label">
                  <Skeleton />
                </span>
              </span>
              <span>
                <Skeleton />
                <span className="skel-long">
                  <Skeleton />
                </span>
                <span className="skel-short">
                  <Skeleton />
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function LegalError({ retry }: { retry: () => void }) {
  return (
    <div className="doc">
      <div className="blk">
        <EmptyState
          icon={<TriangleAlert aria-hidden="true" />}
          title="This page could not be loaded"
          description="Our server did not answer. It is usually back within a minute."
        >
          <Button onClick={retry}>Try again</Button>
        </EmptyState>
      </div>
    </div>
  )
}

export function LegalNotFound() {
  return (
    <div className="doc">
      <div className="blk">
        <EmptyState
          icon={
            <>
              <TriangleAlert aria-hidden="true" />
              <span className="small">404</span>
            </>
          }
          title="Page not found"
          description="The page you are looking for does not exist."
        >
          <Button asChild>
            <Link href="/">
              <ArrowLeft aria-hidden="true" />
              Back to the question box
            </Link>
          </Button>
        </EmptyState>
      </div>
    </div>
  )
}
