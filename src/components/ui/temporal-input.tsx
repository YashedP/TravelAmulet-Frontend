'use client'

import * as React from 'react'
import { Calendar, Clock } from 'lucide-react'

import { cn } from '@/lib/utils'
import { mountPickerFloat, emitPickerValue } from '@/components/ui/select'
import { pickerIcon } from '@/components/ui/picker-icons'
import {
  MONTHS,
  DOW,
  WHEN_EMPTY,
  p2,
  ymd,
  parts,
  parseWhen,
  clock12,
  labelWhen,
  applyTypedWhen,
} from '@/lib/forms/parse-typed-when'

type TemporalInputType = 'date' | 'time' | 'datetime-local'
type TemporalInputProps = Omit<
  React.ComponentProps<'input'>,
  'defaultValue' | 'type' | 'value'
> & { emptyLabel?: string; type: TemporalInputType; value: string }

const ic = pickerIcon

function syncSegs(el: HTMLElement) {
  el.querySelectorAll<HTMLElement>('.seg').forEach((seg) => {
    const on = seg.querySelectorAll<HTMLElement>(
      ':scope > button[aria-pressed="true"]',
    )
    if (on.length !== 1) {
      seg.classList.remove('slide', 'ready')
      return
    }
    const b = on[0]
    seg.style.setProperty('--tx', `${b.offsetLeft}px`)
    seg.style.setProperty('--ty', `${b.offsetTop}px`)
    seg.style.setProperty('--tw', `${b.offsetWidth}px`)
    seg.style.setProperty('--th', `${b.offsetHeight}px`)
    if (!seg.classList.contains('slide')) {
      seg.classList.add('slide')
      setTimeout(() => {
        if (seg.isConnected) seg.classList.add('ready')
      }, 60)
    }
  })
}

function openWhen(
  wrap: HTMLElement,
  text: HTMLInputElement,
  inp: HTMLInputElement,
  settle: () => void,
  enterOnOpen = false,
) {
  const syncWhen = (force = false) => {
    if (force || document.activeElement !== text) text.value = labelWhen(inp)
  }
  const hasD = inp.type !== 'time',
    hasT = inp.type !== 'date',
    T = parts(new Date())
  const sel = parseWhen(inp.value)
  const view = { y: sel.y ?? T.y, m: sel.m ?? T.m }
  let mode: 'days' | 'months' | 'years' = 'days'
  const lo = (inp.min || '').slice(0, 10),
    hi = (inp.max || '').slice(0, 10)
  const el = document.createElement('div')
  el.className = 'float pop when-pop'
  el.id = text.getAttribute('aria-controls')!
  el.setAttribute('role', 'dialog')
  el.setAttribute(
    'aria-label',
    text.getAttribute('aria-label') ||
      WHEN_EMPTY[inp.type as TemporalInputType],
  )
  const commit = () => {
    if (inp.disabled || inp.readOnly) return
    if (hasD && sel.d == null) return
    if (hasT && sel.h == null) {
      if (!hasD) return
      sel.h = 9
      sel.i = 0
    } // a day picked before any time starts at 9:00 AM
    const v =
      (hasD ? ymd(sel.y!, sel.m!, sel.d!) : '') +
      (hasD && hasT ? 'T' : '') +
      (hasT ? `${p2(sel.h!)}:${p2(sel.i!)}` : '')
    emitPickerValue(inp, v)
    syncWhen(true)
  }
  const arrows = `<span><button type="button" class="btn btn-quiet btn-icon btn-sm" data-mv="-1" aria-label="Previous">${ic('chevron-left')}</button><button type="button" class="btn btn-quiet btn-icon btn-sm" data-mv="1" aria-label="Next">${ic('chevron-right')}</button></span>`
  const head = (title: string | number, up?: string) =>
    `<div class="cal-head">${up ? `<button type="button" class="cal-title" data-up aria-label="${title}, ${up}">${title}${ic('chevron-down')}</button>` : `<b>${title}</b>`}${arrows}</div>`
  const yearBase = () => view.y - ((((view.y - 2020) % 12) + 12) % 12) // twelve at a time: 2020 to 2031, 2032 to 2043
  const month = () => {
    if (mode === 'months')
      return `<div class="cal">${head(view.y, 'choose a year')}<div class="cal-body cal-pick">${MONTHS.map((n, k) => `<button type="button" data-month="${k}" class="${view.y === T.y && k === T.m ? 'today' : ''}" aria-selected="${sel.d != null && sel.y === view.y && sel.m === k}">${n.slice(0, 3)}</button>`).join('')}</div></div>`
    if (mode === 'years') {
      const b0 = yearBase()
      return `<div class="cal">${head(`${b0} – ${b0 + 11}`)}<div class="cal-body cal-pick">${Array.from({ length: 12 }, (_, k) => `<button type="button" data-year="${b0 + k}" class="${b0 + k === T.y ? 'today' : ''}" aria-selected="${sel.d != null && sel.y === b0 + k}">${b0 + k}</button>`).join('')}</div></div>`
    }
    const start = 1 - new Date(view.y, view.m, 1).getDay(),
      now = ymd(T.y, T.m, T.d),
      on = sel.d != null ? ymd(sel.y!, sel.m!, sel.d!) : ''
    const cells = Array.from({ length: 42 }, (_, k) => {
      // always six weeks, so the window never changes height
      const dt = new Date(view.y, view.m, start + k),
        key = ymd(dt.getFullYear(), dt.getMonth(), dt.getDate())
      const off = (lo && key < lo) || (hi && key > hi)
      return `<button type="button" role="gridcell" data-day="${key}" class="${dt.getMonth() !== view.m ? 'out' : ''}${key === now ? ' today' : ''}" aria-selected="${key === on}" aria-label="${MONTHS[dt.getMonth()]} ${dt.getDate()}, ${dt.getFullYear()}" tabindex="-1"${off ? ' disabled' : ''}>${dt.getDate()}</button>`
    }).join('')
    return `<div class="cal">${head(`${MONTHS[view.m]} ${view.y}`, 'choose a month')}<div class="cal-body cal-grid" role="grid">${DOW.map((d) => `<span>${d}</span>`).join('')}${cells}</div></div>`
  }
  const time = () => {
    const h = sel.h,
      pm = h != null && h >= 12
    return `<div class="tm"><span class="small">Time</span><span class="tm-f"><input class="tm-n" data-t="h" inputmode="numeric" maxlength="2" autocomplete="off" aria-label="Hour" placeholder="--" value="${h == null ? '' : h % 12 || 12}"><i>:</i><input class="tm-n" data-t="i" inputmode="numeric" maxlength="2" autocomplete="off" aria-label="Minute" placeholder="--" value="${h == null ? '' : p2(sel.i!)}"></span>
        <div class="seg" role="group" aria-label="AM or PM"><button type="button" data-ap="am" aria-pressed="${h != null && !pm}">AM</button><button type="button" data-ap="pm" aria-pressed="${pm}">PM</button></div></div>`
  }
  const quick = () =>
    `<div class="tlist" role="listbox" aria-label="Common times">${Array.from(
      { length: 48 },
      (_, k) => {
        const h = k >> 1,
          i = (k & 1) * 30
        return `<button type="button" role="option" data-q="${h}:${i}" aria-selected="${sel.h === h && sel.i === i}"><span>${clock12(h, i)}</span>${ic('check')}</button>`
      },
    ).join('')}</div>`
  const draw = () => {
    const top = el.querySelector<HTMLInputElement>('.tlist')?.scrollTop
    el.innerHTML =
      (hasD ? month() : '') +
      (hasT ? time() : '') +
      (!hasD ? quick() : '') +
      `<div class="pop-foot">${inp.required ? '<span></span>' : `<button type="button" class="btn btn-quiet btn-sm" data-clear${inp.value ? '' : ' disabled'}>Clear</button>`}${hasD ? '<button type="button" class="btn btn-quiet btn-sm" data-today>Today</button>' : ''}<button type="button" class="btn btn-sm" data-done>Done</button></div>`
    syncSegs(el)
    const list = el.querySelector<HTMLInputElement>('.tlist')
    if (list) {
      const cur = list.querySelector<HTMLElement>('[aria-selected="true"]')
      if (top != null && !cur) list.scrollTop = top
      else if (cur) list.scrollTop = cur.offsetTop - list.offsetTop - 93
    }
  }
  const focusDay = (key: string) => {
    const c = el.querySelector<HTMLInputElement>(`[data-day="${key}"]`)
    if (c) {
      el.querySelectorAll<HTMLInputElement>('[data-day]').forEach(
        (x) => (x.tabIndex = -1),
      )
      c.tabIndex = 0
      c.focus({ preventScroll: true })
    }
  }
  const done = () => {
    window.close()
  }
  // what was typed moves the window with it: a month alone turns the page, a day picks, a time sets the clock
  const typed = (str: string) => {
    const next = applyTypedWhen(str, inp.type, inp.value, view, new Date(), sel)
    Object.assign(view, next.view)
    if (hasD) mode = 'days'
    // A typed value outside min/max is refused the way a disabled day is: the
    // window still turns to it, but nothing is picked, and leaving the field
    // puts back the value it had.
    const v = next.value,
      below = !!inp.min && v.slice(0, inp.min.length) < inp.min,
      above = !!inp.max && v.slice(0, inp.max.length) > inp.max
    if (v !== inp.value && (below || above)) {
      draw()
      return
    }
    Object.assign(sel, next.selection)
    if (
      (!hasD || sel.d != null) &&
      (!hasT || sel.h != null) &&
      !inp.disabled &&
      !inp.readOnly
    ) {
      emitPickerValue(inp, next.value)
      syncWhen()
    }
    draw()
  }
  draw()
  const window = mountPickerFloat(wrap, el, { focus: text, settle })
  draw()
  window.place()
  const enter = () => {
    if (hasD) {
      mode = 'days'
      draw()
      focusDay(
        sel.d != null && sel.y === view.y && sel.m === view.m
          ? ymd(sel.y!, sel.m!, sel.d!)
          : view.y === T.y && view.m === T.m
            ? ymd(T.y, T.m, T.d)
            : ymd(view.y, view.m, 1),
      )
    } else
      el.querySelector<HTMLInputElement>('.tm-n')?.focus({
        preventScroll: true,
      })
  }
  if (enterOnOpen) enter()

  // pointing at the window never takes the cursor out of the field, so you can type and click in any order
  el.addEventListener('mousedown', (e) => {
    if (!(e.target as Element).closest<HTMLInputElement>('.tm-n'))
      e.preventDefault()
  })
  el.addEventListener('click', (e) => {
    e.stopPropagation() // the window redraws itself, so the thing clicked may be gone by the time the page asks whether the click was inside it
    const inside = el.contains(document.activeElement),
      back = (q: string) => {
        if (inside) {
          const n = el.querySelector<HTMLInputElement>(q)
          if (n) n.focus({ preventScroll: true })
        }
      }
    const day = (e.target as Element).closest<HTMLInputElement>('[data-day]'),
      mv = (e.target as Element).closest<HTMLInputElement>('[data-mv]'),
      ap = (e.target as Element).closest<HTMLInputElement>('[data-ap]'),
      q = (e.target as Element).closest<HTMLInputElement>('[data-q]'),
      mo = (e.target as Element).closest<HTMLInputElement>('[data-month]'),
      yr = (e.target as Element).closest<HTMLInputElement>('[data-year]')
    if (day) {
      const [y, m, d] = day.dataset.day!.split('-').map(Number)
      sel.y = y
      sel.m = m - 1
      sel.d = d
      view.y = y
      view.m = m - 1
      commit()
      if (!hasT) return done()
      draw()
      if (inside) focusDay(day.dataset.day!)
    } else if (mv) {
      const n = +mv.dataset.mv!
      if (mode === 'days') {
        const dt = new Date(view.y, view.m + n, 1)
        view.y = dt.getFullYear()
        view.m = dt.getMonth()
      } else view.y += mode === 'months' ? n : n * 12
      draw()
      back(`[data-mv="${n}"]`)
    } else if ((e.target as Element).closest<HTMLInputElement>('[data-up]')) {
      mode = mode === 'days' ? 'months' : 'years'
      draw()
      back('[data-up], [data-year][aria-selected="true"], [data-year]')
    } else if (mo) {
      view.m = +mo.dataset.month!
      mode = 'days'
      draw()
      back('[data-up]')
    } else if (yr) {
      view.y = +yr.dataset.year!
      mode = 'months'
      draw()
      back('[data-up]')
    } else if (ap) {
      if (sel.h == null) {
        sel.h = 9
        sel.i = 0
      }
      sel.h = (sel.h % 12) + (ap.dataset.ap === 'pm' ? 12 : 0)
      commit()
      draw()
      back(`[data-ap="${ap.dataset.ap}"]`)
    } else if (q) {
      const [qh, qi] = q.dataset.q!.split(':').map(Number)
      sel.h = qh
      sel.i = qi
      commit()
      done()
    } else if (
      (e.target as Element).closest<HTMLInputElement>('[data-today]')
    ) {
      Object.assign(sel, T)
      view.y = T.y
      view.m = T.m
      mode = 'days'
      commit()
      if (!hasT) return done()
      draw()
      if (inside) focusDay(ymd(T.y, T.m, T.d))
    } else if (
      (e.target as Element).closest<HTMLInputElement>('[data-clear]')
    ) {
      emitPickerValue(inp, '')
      syncWhen(true)
      done()
    } else if ((e.target as Element).closest<HTMLInputElement>('[data-done]'))
      done()
  })
  // the two numbers: type them, or step them with the arrow keys; the hour wraps 1 to 12 and the minutes 0 to 59
  const ampm = () =>
    el
      .querySelectorAll<HTMLInputElement>('[data-ap]')
      .forEach((b) =>
        b.setAttribute(
          'aria-pressed',
          String(sel.h != null && (b.dataset.ap === 'pm') === sel.h! >= 12),
        ),
      )
  const setPart = (f: HTMLInputElement, n: number) => {
    if (sel.h == null) {
      sel.h = 9
      sel.i = 0
    }
    if (f.dataset.t === 'h') {
      const pm = sel.h >= 12
      sel.h = (((n % 12) + 12) % 12) + (pm ? 12 : 0)
    } else sel.i = ((n % 60) + 60) % 60
    commit()
    ampm()
    syncSegs(el)
  }
  el.addEventListener('input', (e) => {
    e.stopPropagation()
    const f = (e.target as Element).closest<HTMLInputElement>('.tm-n')
    if (!f) return
    f.value = f.value.replace(/\D/g, '')
    if (f.value === '') return
    const n = +f.value
    if (f.dataset.t === 'h' ? n >= 1 && n <= 12 : n <= 59) {
      setPart(f, n)
      if (f.value.length === 2 && f.dataset.t === 'h') {
        const nx = el.querySelector<HTMLInputElement>('[data-t="i"]')
        nx?.focus()
        nx?.select()
      }
    }
  })
  el.addEventListener('focusin', (e) => {
    const f = (e.target as Element).closest<HTMLInputElement>('.tm-n')
    if (f) f.select()
  })
  el.addEventListener('focusout', (e) => {
    const f = (e.target as Element).closest<HTMLInputElement>('.tm-n')
    if (f && sel.h != null)
      f.value = f.dataset.t === 'h' ? String(sel.h! % 12 || 12) : p2(sel.i!)
  })
  el.addEventListener('keydown', (e) => {
    const f = (e.target as Element).closest<HTMLInputElement>('.tm-n'),
      day = (e.target as Element).closest<HTMLInputElement>('[data-day]')
    if (f && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault()
      const cur =
        sel.h == null
          ? f.dataset.t === 'h'
            ? 9
            : 0
          : f.dataset.t === 'h'
            ? sel.h % 12
            : sel.i!
      setPart(f, cur + (e.key === 'ArrowUp' ? 1 : -1))
      f.value = f.dataset.t === 'h' ? String(sel.h! % 12 || 12) : p2(sel.i!)
      f.select()
    } else if (f && e.key === 'Enter') {
      e.preventDefault()
      done()
    } else if (
      day &&
      [
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
        'PageUp',
        'PageDown',
        'Home',
        'End',
      ].includes(e.key)
    ) {
      e.preventDefault()
      const [y, m, d] = day.dataset.day!.split('-').map(Number),
        dt = new Date(y, m - 1, d)
      if (e.key === 'PageUp' || e.key === 'PageDown') {
        // the same day next or last month, or that month's last day when it is shorter (31 Dec to 30 Nov)
        const to = m - 1 + (e.key === 'PageDown' ? 1 : -1)
        dt.setDate(1)
        dt.setMonth(to)
        dt.setDate(Math.min(d, new Date(y, to + 1, 0).getDate()))
      } else
        dt.setDate(
          d +
            (
              {
                ArrowLeft: -1,
                ArrowRight: 1,
                ArrowUp: -7,
                ArrowDown: 7,
                Home: -dt.getDay(),
                End: 6 - dt.getDay(),
              } as Record<string, number>
            )[e.key],
        )
      const key = ymd(dt.getFullYear(), dt.getMonth(), dt.getDate())
      if (dt.getMonth() !== view.m || dt.getFullYear() !== view.y) {
        view.y = dt.getFullYear()
        view.m = dt.getMonth()
        draw()
      }
      focusDay(key)
    } else if (e.key === 'Enter' && !f && !day) {
      e.preventDefault()
      ;(e.target as HTMLButtonElement).click()
    }
  })

  return {
    ...window,
    typed,
    enter,
    done,
    el,
    get closed() {
      return window.closed
    },
  }
}

const TemporalInput = React.forwardRef<HTMLInputElement, TemporalInputProps>(
  function TemporalInput(
    { id, className, emptyLabel, style, type, value, ...props },
    forwardedRef,
  ) {
    const native = React.useRef<HTMLInputElement>(null)
    const popupId = React.useId()
    const text = React.useRef<HTMLInputElement>(null)
    const wrap = React.useRef<HTMLSpanElement>(null)
    const icon = React.useRef<HTMLButtonElement>(null)
    React.useImperativeHandle(forwardedRef, () => native.current!, [])
    React.useLayoutEffect(() => {
      if (text.current && document.activeElement !== text.current)
        text.current.value = labelWhen({ value, type })
    }, [value, type])
    React.useEffect(() => {
      const inp = native.current!,
        field = text.current!,
        anchor = wrap.current!,
        trigger = icon.current!
      let window: ReturnType<typeof openWhen> | undefined
      const sync = () => {
        if (document.activeElement !== field) field.value = labelWhen(inp)
      }
      const settle = () => {
        if (!field.value.trim() && inp.value && !inp.required && !inp.readOnly)
          emitPickerValue(inp, '')
        field.value = labelWhen(inp)
      }
      const open = (enter = false) => {
        if (inp.disabled || inp.readOnly) return
        if (!window || window.closed) {
          window?.dispose()
          window = openWhen(anchor, field, inp, settle, enter)
        } else if (enter) window.enter()
      }
      const click = () => open()
      const toggle = (event: MouseEvent) => {
        event.preventDefault()
        if (window && !window.closed) window.close()
        else open()
        field.focus({ preventScroll: true })
      }
      const input = () => {
        open()
        window?.typed(field.value)
      }
      const key = (event: KeyboardEvent) => {
        if (event.key === 'ArrowDown') {
          event.preventDefault()
          open(true)
        } else if (event.key === 'Enter') {
          event.preventDefault()
          settle()
          window?.close()
        } else if (event.key === 'Escape') settle()
      }
      // pressing the icon keeps the cursor in the field, so a second press closes the window
      const hold = (event: MouseEvent) => event.preventDefault()
      const blur = (event: FocusEvent) => {
        if (
          window &&
          !window.closed &&
          event.relatedTarget instanceof Node &&
          window.el.contains(event.relatedTarget)
        )
          return
        settle()
        // focus went somewhere else on purpose: close without pulling it back
        if (event.relatedTarget) window?.close(false)
        inp.dispatchEvent(
          new FocusEvent('focusout', {
            bubbles: true,
            relatedTarget: event.relatedTarget,
          }),
        )
      }
      // An own property shadows the prototype's focus without assigning to
      // it, so a patched or read-only prototype (user-event) is left alone.
      Object.defineProperty(inp, 'focus', {
        configurable: true,
        writable: true,
        value: (options?: FocusOptions) => field.focus(options),
      })
      const reset = () => setTimeout(sync, 0)
      inp.form?.addEventListener('reset', reset)
      inp.addEventListener('change', sync)
      field.addEventListener('click', click)
      field.addEventListener('input', input)
      field.addEventListener('keydown', key)
      field.addEventListener('blur', blur)
      trigger.addEventListener('click', toggle)
      trigger.addEventListener('mousedown', hold)
      return () => {
        window?.dispose()
        delete (inp as unknown as Record<string, unknown>).focus
        inp.form?.removeEventListener('reset', reset)
        inp.removeEventListener('change', sync)
        field.removeEventListener('click', click)
        field.removeEventListener('input', input)
        field.removeEventListener('keydown', key)
        field.removeEventListener('blur', blur)
        trigger.removeEventListener('click', toggle)
        trigger.removeEventListener('mousedown', hold)
      }
    }, [type])
    const invalid =
      props['aria-invalid'] === true || props['aria-invalid'] === 'true'
    const Icon = type === 'time' ? Clock : Calendar
    return (
      <>
        <span
          ref={wrap}
          className="when"
          data-slot="temporal-input-control"
          data-disabled={props.disabled ? 'true' : undefined}
          data-invalid={invalid ? 'true' : undefined}
          aria-expanded="false"
          style={style}
        >
          <input
            ref={text}
            id={id}
            className={cn('input when-t', invalid && 'is-invalid', className)}
            type="text"
            role="combobox"
            aria-controls={popupId}
            aria-haspopup="dialog"
            aria-expanded="false"
            autoComplete="off"
            spellCheck={false}
            placeholder={emptyLabel ?? WHEN_EMPTY[type]}
            disabled={props.disabled}
            readOnly={props.readOnly}
            aria-label={props['aria-label']}
            aria-labelledby={props['aria-labelledby']}
            aria-describedby={props['aria-describedby']}
            aria-invalid={props['aria-invalid']}
            aria-required={props.required}
            tabIndex={props.tabIndex}
            autoFocus={props.autoFocus}
            accessKey={props.accessKey}
            title={props.title}
            defaultValue={labelWhen({ value, type })}
          />
          <button
            ref={icon}
            type="button"
            className="when-i"
            tabIndex={-1}
            aria-label="Open"
            disabled={props.disabled || props.readOnly}
          >
            <Icon className="lucide" aria-hidden="true" />
          </button>
        </span>
        <input
          {...props}
          ref={native}
          id={id ? `${id}-native` : undefined}
          type={type}
          value={value}
          className="input"
          data-picked=""
          data-slot="temporal-input"
          hidden
          autoFocus={false}
          aria-hidden="true"
          aria-label={undefined}
          aria-labelledby={undefined}
          tabIndex={-1}
          onInvalid={(event) => {
            event.preventDefault()
            text.current?.focus()
            props.onInvalid?.(event)
          }}
        />
      </>
    )
  },
)

export { TemporalInput }
export type { TemporalInputProps, TemporalInputType }
