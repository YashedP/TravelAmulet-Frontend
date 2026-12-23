import { Skeleton } from '@/components/ui/skeleton'

export function LoadingLine({ className = '' }: { className?: string }) {
  return (
    <div className={`sk ${className}`} aria-hidden="true">
      <Skeleton />
    </div>
  )
}
