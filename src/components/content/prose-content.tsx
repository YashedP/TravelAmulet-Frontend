'use client'

import { Check, Copy } from 'lucide-react'
import { memo, useEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type CodeTarget = { wrapper: HTMLDivElement; pre: HTMLPreElement }

export function ProseContent({
  html,
  className,
}: {
  html: string
  className?: string
}) {
  const container = useRef<HTMLDivElement>(null)
  const [targets, setTargets] = useState<CodeTarget[]>([])

  useEffect(() => {
    const root = container.current
    if (!root) return
    const wrapped: Array<{ wrapper: HTMLDivElement; element: Element }> = []
    const wrap = (element: Element, className: string) => {
      const wrapper = document.createElement('div')
      wrapper.className = className
      element.before(wrapper)
      wrapper.append(element)
      wrapped.push({ wrapper, element })
      return wrapper
    }
    root.querySelectorAll('table').forEach((table) => wrap(table, 'tablewrap'))
    const blocks = Array.from(root.querySelectorAll('pre')).map((pre) => {
      // long lines scroll sideways, for the keyboard too
      pre.tabIndex = 0
      return { wrapper: wrap(pre, 'codeblock'), pre }
    })
    setTargets(blocks)
    return () =>
      wrapped.forEach(({ wrapper, element }) => {
        wrapper.before(element)
        wrapper.remove()
      })
  }, [html])

  return (
    <>
      <ProseHtml html={html} className={className} container={container} />
      {targets.map(({ wrapper, pre }, index) =>
        createPortal(<CodeCopy pre={pre} />, wrapper, String(index)),
      )}
    </>
  )
}

// React must leave this subtree alone when copy-button portals update.
// Its wrappers belong to the enhancement effect, not to the HTML renderer.
const ProseHtml = memo(function ProseHtml({
  html,
  className,
  container,
}: {
  html: string
  className?: string
  container: RefObject<HTMLDivElement | null>
}) {
  return (
    <div
      id="docs-content"
      ref={container}
      className={cn('prose', className)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
})

function CodeCopy({ pre }: { pre: HTMLPreElement }) {
  const [status, setStatus] = useState<'Copy' | 'Copied' | 'Failed'>('Copy')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-label="Copy code"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(pre.textContent ?? '')
          setStatus('Copied')
        } catch {
          setStatus('Failed')
        }
        if (timer.current) clearTimeout(timer.current)
        timer.current = setTimeout(() => setStatus('Copy'), 1500)
      }}
    >
      {status === 'Copied' ? (
        <Check aria-hidden="true" />
      ) : (
        <Copy aria-hidden="true" />
      )}
      <span>{status}</span>
    </Button>
  )
}
