import { notFound } from 'next/navigation'

/** Any address no other route owns, so it gets this site's own 404 page. */
export default function MissingPage() {
  notFound()
}
