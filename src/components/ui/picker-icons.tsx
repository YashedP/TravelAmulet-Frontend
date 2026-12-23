'use client'

import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { Check, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'

const icons = {
  check: Check,
  'chevron-down': ChevronDown,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
}

export type PickerIconName = keyof typeof icons

let markup: Record<string, string> | undefined

/**
 * The pickers build their windows from markup, as system.js does. React draws
 * their icons once, off the page, the first time a window opens; the windows
 * copy that markup. Call from an event, never during a render.
 */
export function pickerIcon(name: PickerIconName) {
  if (!markup) {
    const host = document.createElement('div')
    const root = createRoot(host)
    const names = Object.keys(icons) as PickerIconName[]
    flushSync(() =>
      root.render(
        names.map((key) => {
          const Icon = icons[key]
          return <Icon key={key} className="lucide" aria-hidden="true" />
        }),
      ),
    )
    const drawn = Array.from(host.children)
    markup = Object.fromEntries(
      names.map((key, index) => [key, drawn[index]?.outerHTML ?? '']),
    )
    root.unmount()
  }
  return markup[name] ?? ''
}
