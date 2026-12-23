'use client'
import * as React from 'react'

/*
 * Escape goes to the layer that holds focus.
 *
 * Radix listens for Escape on the document from the highest dismissable layer
 * only, and a layer learns it is highest one render after it mounts: it joins
 * the stack in an effect, announces it, and every layer re-renders and swaps
 * its listener in a later commit. A dialog asked from a drawer takes focus
 * before that commit, so an Escape pressed in between reaches the drawer's
 * stale listener and is swallowed there (the drawer refuses to close while it
 * is asking), leaving the dialog open.
 *
 * Sheet, Dialog and AlertDialog therefore register their content node with a
 * handler that runs that layer's own Escape logic, and a layer handed an
 * Escape whose target sits in another registered layer passes it on to that
 * layer instead of acting on it.
 */

type EscapeHandler = (event: KeyboardEvent) => void

const layers = new Map<HTMLElement, EscapeHandler>()

function ownerOf(target: EventTarget | null) {
  if (!(target instanceof Node)) return undefined
  for (const node of layers.keys()) if (node.contains(target)) return node
  return undefined
}

function setRef<T>(ref: React.Ref<T> | undefined, value: T | null) {
  if (typeof ref === 'function') return ref(value)
  if (ref) ref.current = value
}

type OverlayState = {
  open: boolean
  setOpen: (open: boolean) => void
}

const OverlayContext = React.createContext<OverlayState | null>(null)

/** Holds a Radix root's open state so its content can close it on Escape. */
export function useOverlayRoot({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
}: {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const [uncontrolled, setUncontrolled] = React.useState(defaultOpen)
  const controlled = openProp !== undefined
  const open = controlled ? openProp : uncontrolled
  const change = React.useRef(onOpenChange)
  React.useLayoutEffect(() => {
    change.current = onOpenChange
  })
  const setOpen = React.useCallback(
    (next: boolean) => {
      if (!controlled) setUncontrolled(next)
      change.current?.(next)
    },
    [controlled],
  )
  const state = React.useMemo(() => ({ open, setOpen }), [open, setOpen])
  return { state, open, setOpen }
}

export function OverlayProvider({
  state,
  children,
}: {
  state: OverlayState
  children: React.ReactNode
}) {
  return (
    <OverlayContext.Provider value={state}>{children}</OverlayContext.Provider>
  )
}

/**
 * Props for a Radix content element: a ref that registers the layer, and an
 * `onEscapeKeyDown` that passes Escapes meant for another layer on.
 */
export function useOverlayLayer<T extends HTMLElement>({
  ref,
  onEscapeKeyDown,
}: {
  ref?: React.Ref<T>
  onEscapeKeyDown?: EscapeHandler
}) {
  const overlay = React.useContext(OverlayContext)
  const [node, setNode] = React.useState<T | null>(null)
  const own = React.useRef<EscapeHandler>(() => {})
  React.useLayoutEffect(() => {
    own.current = (event) => {
      onEscapeKeyDown?.(event)
      if (event.defaultPrevented) return
      event.preventDefault()
      overlay?.setOpen(false)
    }
  })
  React.useLayoutEffect(() => {
    if (!node) return
    layers.set(node, (event) => own.current(event))
    return () => {
      layers.delete(node)
    }
  }, [node])

  const composedRef = React.useCallback(
    (element: T | null) => {
      setNode(element)
      return setRef(ref, element)
    },
    [ref],
  )

  return {
    ref: composedRef,
    onEscapeKeyDown: (event: KeyboardEvent) => {
      const owner = ownerOf(event.target)
      if (owner && node && owner !== node) {
        // meant for a layer above this one whose listener is not up yet
        layers.get(owner)?.(event)
        event.preventDefault()
        return
      }
      onEscapeKeyDown?.(event)
    },
  }
}
