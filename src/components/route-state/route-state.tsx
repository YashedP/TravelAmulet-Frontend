import Link from 'next/link'
import { ArrowLeft, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { PublicRouteFrame } from './route-frame'

type RouteStateProps = {
  eyebrow?: string
  title: string
  description: string
  action?: { label: string; href: string }
}

export function RouteState({
  eyebrow,
  title,
  description,
  action,
}: RouteStateProps) {
  return (
    <PublicRouteFrame>
      <div className="blk bad">
        <EmptyState
          icon={
            <>
              <TriangleAlert aria-hidden="true" />
              {eyebrow && <span className="code">{eyebrow}</span>}
            </>
          }
          title={title}
          description={description}
        >
          {action && (
            <Button asChild>
              <Link href={action.href}>
                <ArrowLeft aria-hidden="true" />
                {action.label}
              </Link>
            </Button>
          )}
        </EmptyState>
      </div>
    </PublicRouteFrame>
  )
}
