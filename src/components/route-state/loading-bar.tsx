import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

/** Shape belongs to the layout wrapper; the shared skeleton supplies the fill. */
export function LoadingBar({ className }: { className?: string }) {
  return (
    <div className={cn('loading-bar', className)} aria-hidden="true">
      <Skeleton />
    </div>
  )
}
