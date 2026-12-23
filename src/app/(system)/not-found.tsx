import { RouteState } from '@/components/route-state/route-state'
import { frontendPaths } from '@/config/paths'

export default function NotFound() {
  return (
    <RouteState
      eyebrow="404"
      title="Page Not Found"
      description="The page you are looking for does not exist."
      action={{ label: 'Back to Home', href: frontendPaths.home }}
    />
  )
}
