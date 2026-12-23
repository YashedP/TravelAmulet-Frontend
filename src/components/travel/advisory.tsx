import type { Place } from '@/fixtures/travel'
import { advisoryLabel } from '@/lib/travel/format'

/** The advisory in full, for the table and the place page. */
export function AdvisoryText({ place }: { place: Place }) {
  const { advisory } = place
  if (!advisory) return <>No US advisory: this is in the United States</>
  return (
    <>
      US advisory <a href={advisory.url}>{advisoryLabel(advisory)}</a>
      {advisory.reason && `, for ${advisory.reason}`}
    </>
  )
}
