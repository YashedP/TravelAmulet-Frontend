'use client'

import * as React from 'react'
import { quick, noMotion } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { pickerIcon } from '@/components/ui/picker-icons'

let activePicker: ((restoreFocus?: boolean) => void) | undefined

// Shared by the two System pickers. The float belongs to the nearest dialog so
// Radix's focus scope and dismissable layer see its interactions as inside.
export function mountPickerFloat(
  anchor: HTMLElement,
  el: HTMLDivElement,
  {
    select = false,
    focus = anchor,
    settle = () => {},
  }: {
    select?: boolean
    focus?: HTMLElement
    settle?: () => void
  } = {},
) {
  activePicker?.(false)
  const host =
    anchor.closest<HTMLElement>('[role="dialog"], [role="alertdialog"]') ??
    document.body
  host.append(el)
  // The top layer escapes a scrolling or transformed dialog's clipping without
  // leaving its DOM focus scope. Manual popovers keep dismissal under System's
  // control and remain visible for the exit animation.
  const topLayer =
    host !== document.body && typeof el.showPopover === 'function'
  if (topLayer) {
    el.popover = 'manual'
    // The browser's own popover box (centred, bordered, scrolling, its own
    // text colour) would override what .float leaves unset; put .float back.
    Object.assign(el.style, {
      margin: '0',
      right: 'auto',
      bottom: 'auto',
      border: '0',
      color: 'inherit',
      overflow: select ? '' : 'visible',
    })
    el.showPopover()
  }
  let closed = false
  let removeTimer: ReturnType<typeof setTimeout> | undefined
  let motionFrame: number | undefined
  const place = () => {
    if (!anchor.isConnected) return close()
    const a = anchor.getBoundingClientRect()
    if (select) el.style.minWidth = `${a.width}px`
    const w = el.offsetWidth,
      h = el.offsetHeight
    const x = Math.max(8, Math.min(innerWidth - w - 8, a.left))
    const up = a.bottom + 6 + h > innerHeight - 8 && a.top - h - 6 >= 8
    const y = up
      ? a.top - h - 6
      : select
        ? a.bottom + 6
        : Math.min(a.bottom + 6, Math.max(8, innerHeight - h - 8))
    let left = x,
      top = y
    // A transformed Radix content establishes a containing block for fixed
    // descendants. Convert the viewport placement into that block's coordinates.
    for (
      let parent: HTMLElement | null = el.parentElement;
      !topLayer && parent && parent !== document.body;
      parent = parent.parentElement
    ) {
      const css = getComputedStyle(parent)
      if (
        [
          css.transform,
          css.translate,
          css.scale,
          css.perspective,
          css.filter,
          css.backdropFilter,
        ].some((v) => v && v !== 'none') ||
        /paint|layout|strict|content/.test(css.contain)
      ) {
        const r = parent.getBoundingClientRect()
        const sx = parent.offsetWidth ? r.width / parent.offsetWidth : 1
        const sy = parent.offsetHeight ? r.height / parent.offsetHeight : 1
        left = (x - r.left) / sx - parent.clientLeft + parent.scrollLeft
        top = (y - r.top) / sy - parent.clientTop + parent.scrollTop
        break
      }
    }
    el.style.left = `${left}px`
    el.style.top = `${top}px`
  }
  const close = (restoreFocus = true) => {
    if (closed) return
    closed = true
    settle()
    el.classList.add('out')
    el.setAttribute('aria-hidden', 'true')
    el.inert = true
    removeTimer = setTimeout(() => el.remove(), noMotion() ? 0 : quick)
    delete anchor.dataset.open
    focus.setAttribute('aria-expanded', 'false')
    document.removeEventListener('click', outside, true)
    window.removeEventListener('pointerdown', press, true)
    window.removeEventListener('keydown', key, true)
    window.removeEventListener('resize', place)
    window.removeEventListener('scroll', scroll, true)
    observer?.disconnect()
    if (motionFrame !== undefined) cancelAnimationFrame(motionFrame)
    if (activePicker === close) activePicker = undefined
    if (restoreFocus) focus.focus({ preventScroll: true })
  }
  const outside = (event: MouseEvent) => {
    const path = event.composedPath()
    // A click elsewhere only closes; focus stays wherever that click put it.
    if (!path.includes(el) && !path.includes(anchor)) close(false)
  }
  // The picker is on top of the dialog it sits in, so a press outside both
  // belongs to the picker alone, as Escape does: it closes the picker and the
  // dialog never hears it (Radix dismisses on pointerdown at the document).
  const press = (event: PointerEvent) => {
    const path = event.composedPath()
    if (path.includes(el) || path.includes(anchor) || path.includes(host))
      return
    event.stopPropagation()
    close(false)
  }
  const key = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      close()
    }
  }
  const scroll = (event: Event) => {
    if (!(event.target instanceof Node) || !el.contains(event.target)) place()
  }
  const observer =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(place)
      : undefined
  observer?.observe(anchor)
  // only the control says it to a screen reader, not the frame around it
  anchor.dataset.open = 'true'
  focus.setAttribute('aria-expanded', 'true')
  activePicker = close
  document.addEventListener('click', outside, true)
  if (host !== document.body)
    window.addEventListener('pointerdown', press, true)
  window.addEventListener('keydown', key, true)
  window.addEventListener('resize', place)
  window.addEventListener('scroll', scroll, { capture: true, passive: true })
  place()
  // Top-layer floats do not inherit a dialog's arrival motion. Follow its
  // anchor while that motion runs, then rely on resize/scroll notifications.
  const followArrival = () => {
    if (closed) return
    place()
    if (
      host
        .getAnimations?.()
        .some((animation) => animation.playState === 'running')
    ) {
      motionFrame = requestAnimationFrame(followArrival)
    }
  }
  if (topLayer) followArrival()
  return {
    close,
    place,
    dispose: () => {
      close(false)
      clearTimeout(removeTimer)
      el.remove()
    },
    get closed() {
      return closed
    },
  }
}

export function emitPickerValue(input: HTMLInputElement, value: string) {
  if (input.value === value) return
  // Bypass React's value tracker so real input/change events reach both React
  // controlled handlers and native listeners, including react-hook-form.
  const prototype = HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

export type SelectProps = React.ComponentPropsWithoutRef<'select'> & {
  auto?: boolean
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  function Select(
    { auto = false, className, id, style, children, ...props },
    forwardedRef,
  ) {
    const native = React.useRef<HTMLSelectElement>(null)
    const popupId = React.useId()
    const ariaLabel = props['aria-label']

    const button = React.useRef<HTMLButtonElement>(null)
    const label = React.useRef<HTMLSpanElement>(null)
    React.useImperativeHandle(forwardedRef, () => native.current!, [])
    React.useLayoutEffect(() => {
      const sel = native.current!,
        b = button.current!,
        text = label.current!
      const sync = () => {
        text.textContent = sel.options[sel.selectedIndex]?.textContent ?? ''
        b.disabled = sel.disabled
      }
      sync()
      // An own property shadows the prototype's focus without assigning to
      // it, so a patched or read-only prototype (user-event) is left alone.
      Object.defineProperty(sel, 'focus', {
        configurable: true,
        writable: true,
        value: (options?: FocusOptions) => b.focus(options),
      })
      // Scripts and form libraries (react-hook-form's setValue and reset) set
      // the value without an event; the stand-in follows them, as in the mock.
      const own = ['value', 'selectedIndex'] as const
      for (const name of own) {
        const native = Object.getOwnPropertyDescriptor(
          HTMLSelectElement.prototype,
          name,
        )!
        Object.defineProperty(sel, name, {
          configurable: true,
          get: () => native.get!.call(sel),
          set: (v) => {
            native.set!.call(sel, v)
            sync()
          },
        })
      }
      sel.addEventListener('change', sync)
      const reset = () => setTimeout(sync, 0)
      sel.form?.addEventListener('reset', reset)
      const observer = new MutationObserver(sync)
      observer.observe(sel, {
        childList: true,
        subtree: true,
        attributes: true,
      })
      return () => {
        delete (sel as unknown as Record<string, unknown>).focus
        for (const name of own)
          delete (sel as unknown as Record<string, unknown>)[name]
        sel.removeEventListener('change', sync)
        sel.form?.removeEventListener('reset', reset)
        observer.disconnect()
      }
    })
    React.useEffect(() => {
      const b = button.current!,
        sel = native.current!
      let window: ReturnType<typeof mountPickerFloat> | undefined
      const open = () => {
        if (window && !window.closed) {
          window.close()
          return
        }
        if (sel.disabled) return
        const el = document.createElement('div')
        el.className = 'float menu list'
        el.setAttribute('role', 'listbox')
        if (ariaLabel) el.setAttribute('aria-label', ariaLabel)
        el.id = popupId
        const opts = Array.from(sel.options).map((option, index) => {
          const item = document.createElement('button')
          item.type = 'button'
          item.setAttribute('role', 'option')
          item.setAttribute('aria-selected', String(option.selected))
          item.disabled =
            option.disabled ||
            (option.parentElement instanceof HTMLOptGroupElement &&
              option.parentElement.disabled)
          const text = document.createElement('span')
          text.textContent = option.textContent
          item.append(text)
          item.insertAdjacentHTML('beforeend', pickerIcon('check'))
          item.addEventListener('click', () => {
            if (item.disabled || sel.disabled) return
            if (sel.multiple) {
              option.selected = !option.selected
              sel.dispatchEvent(new Event('input', { bubbles: true }))
              sel.dispatchEvent(new Event('change', { bubbles: true }))
            } else if (sel.selectedIndex !== index) {
              sel.selectedIndex = index
              sel.dispatchEvent(new Event('input', { bubbles: true }))
              sel.dispatchEvent(new Event('change', { bubbles: true }))
            }
            window?.close()
          })
          el.append(item)
          return item
        })
        window?.dispose()
        window = mountPickerFloat(b, el, {
          select: true,
          // closed by a click elsewhere: focus left the field from inside the list
          settle: () =>
            setTimeout(() => {
              if (document.activeElement !== b)
                sel.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
            }, 0),
        })
        const enabled = opts.filter((o) => !o.disabled)
        const focusOption = (item?: HTMLButtonElement) => {
          item?.focus({ preventScroll: true })
          item?.scrollIntoView?.({ block: 'nearest' })
        }
        focusOption(
          opts.find(
            (o) => o.getAttribute('aria-selected') === 'true' && !o.disabled,
          ) ?? enabled[0],
        )
        let typed = '',
          typedAt = 0
        el.addEventListener('keydown', (event) => {
          const i = enabled.indexOf(document.activeElement as HTMLButtonElement)
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            focusOption(
              enabled[
                Math.max(
                  0,
                  Math.min(
                    enabled.length - 1,
                    i + (event.key === 'ArrowDown' ? 1 : -1),
                  ),
                )
              ],
            )
          } else if (event.key === 'Home' || event.key === 'End') {
            event.preventDefault()
            focusOption(enabled[event.key === 'Home' ? 0 : enabled.length - 1])
          } else if (event.key === 'Tab') {
            event.preventDefault()
            window?.close()
          } else if (event.key === 'Enter') {
            event.preventDefault()
            ;(document.activeElement as HTMLButtonElement)?.click()
          } else if (event.key.length === 1 && event.key !== ' ') {
            typed =
              (Date.now() - typedAt > 600 ? '' : typed) +
              event.key.toLowerCase()
            typedAt = Date.now()
            focusOption(
              enabled.find((o) =>
                o.textContent?.trim().toLowerCase().startsWith(typed),
              ),
            )
          }
        })
      }
      const key = (event: KeyboardEvent) => {
        if (
          (event.key === 'ArrowDown' || event.key === 'ArrowUp') &&
          (!window || window.closed)
        ) {
          event.preventDefault()
          open()
        }
      }
      b.addEventListener('click', open)
      b.addEventListener('keydown', key)
      return () => {
        b.removeEventListener('click', open)
        b.removeEventListener('keydown', key)
        window?.dispose()
      }
    }, [ariaLabel, popupId])
    return (
      <>
        <button
          ref={button}
          type="button"
          id={id}
          className={cn('select pick', auto && 'auto', className)}
          disabled={props.disabled}
          role="combobox"
          aria-controls={popupId}
          aria-haspopup="listbox"
          aria-expanded="false"
          aria-label={props['aria-label']}
          aria-labelledby={props['aria-labelledby']}
          aria-describedby={props['aria-describedby']}
          aria-invalid={props['aria-invalid']}
          aria-required={props.required}
          autoFocus={props.autoFocus}
          accessKey={props.accessKey}
          title={props.title}
          tabIndex={props.tabIndex}
          style={style}
          onBlur={(event) => {
            // Opening the list moves focus into it; that is not leaving the field.
            const to = event.relatedTarget
            if (to && document.getElementById(popupId)?.contains(to)) return
            native.current?.dispatchEvent(
              new FocusEvent('focusout', { bubbles: true }),
            )
          }}
        >
          <span ref={label} />
        </button>
        <select
          {...props}
          ref={native}
          id={id ? `${id}-native` : undefined}
          className="select"
          data-picked=""
          hidden
          autoFocus={false}
          tabIndex={-1}
          aria-hidden="true"
          aria-label={undefined}
          aria-labelledby={undefined}
          onInvalid={(event) => {
            event.preventDefault()
            button.current?.focus()
            props.onInvalid?.(event)
          }}
        >
          {children}
        </select>
      </>
    )
  },
)
