import Link from 'next/link'
import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ElementRef,
} from 'react'

type SessionBoundaryLinkProps = Omit<
  ComponentPropsWithoutRef<typeof Link>,
  'prefetch'
>

export const SessionBoundaryLink = forwardRef<
  ElementRef<typeof Link>,
  SessionBoundaryLinkProps
>(function SessionBoundaryLink(props, ref) {
  return <Link ref={ref} {...props} prefetch={false} />
})
