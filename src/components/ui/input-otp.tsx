'use client'

import { Minus } from 'lucide-react'
import * as React from 'react'
import { cn } from '@/lib/utils'

type SlotState = {
  char: string
  hasFakeCaret: boolean
  isActive: boolean
  selected: boolean
  invalid: boolean
  disabled: boolean
}
const OTPContext = React.createContext<SlotState[]>([])
type InputOTPProps = Omit<
  React.ComponentProps<'input'>,
  'onChange' | 'value' | 'children'
> & {
  value?: string
  onChange?: (value: string) => void
  onComplete?: (value: string) => void
  pasteTransformer?: (value: string) => string
  containerClassName?: string
  children: React.ReactNode
}

function InputOTP({
  value: controlledValue,
  defaultValue,
  onChange,
  onComplete,
  maxLength = 8,
  pattern,
  pasteTransformer,
  containerClassName,
  children,
  className,
  onFocus,
  onBlur,
  onSelect,
  onKeyDown,
  onPaste,
  disabled,
  ref,
  ...props
}: InputOTPProps) {
  const [uncontrolledValue, setUncontrolledValue] = React.useState(
    String(defaultValue ?? ''),
  )
  const value = controlledValue ?? uncontrolledValue
  const input = React.useRef<HTMLInputElement | null>(null)
  const [focused, setFocused] = React.useState(false)
  const [selection, setSelection] = React.useState([0, 0])
  const allowed = pattern ? new RegExp(pattern) : null
  const normalize = (text: string) => pasteTransformer?.(text) ?? text
  const readSelection = () => {
    if (input.current)
      setSelection([
        input.current.selectionStart ?? 0,
        input.current.selectionEnd ?? 0,
      ])
  }
  const place = (pos: number, nextValue = value) => {
    const at = Math.max(0, Math.min(pos, nextValue.length, maxLength - 1))
    input.current?.setSelectionRange(at, at)
    setSelection([at, at])
  }
  const update = (nextValue: string, pos: number) => {
    if (input.current) input.current.value = nextValue
    if (controlledValue === undefined) setUncontrolledValue(nextValue)
    onChange?.(nextValue)
    place(pos, nextValue)
    if (nextValue.length === maxLength && nextValue !== value)
      onComplete?.(nextValue)
  }
  React.useEffect(() => {
    const read = () => {
      if (document.activeElement === input.current) readSelection()
    }
    document.addEventListener('selectionchange', read)
    return () => document.removeEventListener('selectionchange', read)
  }, [])
  const invalid = Boolean(
    props['aria-invalid'] && props['aria-invalid'] !== 'false',
  )
  // A value set from outside (cleared after a refused code) moves the caret without a selectionchange in WebKit,
  // so the drawn position never passes the value's end.
  const [start, end] = selection.map((at) => Math.min(at, value.length))
  const slots = Array.from({ length: maxLength }, (_, index) => {
    const selected =
      focused && !disabled && start !== end && index >= start && index < end
    const isActive =
      focused &&
      !disabled &&
      start === end &&
      index === Math.min(start, maxLength - 1)
    return {
      char: value[index] ?? '',
      isActive,
      selected,
      hasFakeCaret: isActive && !value[index],
      invalid,
      disabled: Boolean(disabled),
    }
  })
  return (
    <div
      data-slot="input-otp"
      className={cn(
        // auth.html .code: the wells take the clicks; the real input sits under them, unseen
        'code relative cursor-text',
        disabled && 'off cursor-default opacity-45',
        invalid && 'bad',
        containerClassName,
      )}
      onMouseDown={(event) => {
        if (disabled) return
        event.preventDefault()
        const cell = (event.target as HTMLElement).closest<HTMLElement>(
          '[data-otp-index]',
        )
        input.current?.focus({ preventScroll: true })
        place(cell ? Number(cell.dataset.otpIndex) : maxLength)
      }}
    >
      <input
        {...props}
        ref={(node) => {
          input.current = node
          if (typeof ref === 'function') ref(node)
          else if (ref) ref.current = node
        }}
        className={cn(
          'pointer-events-none absolute inset-0 m-0 size-full border-0 p-0 text-[16px] opacity-0 outline-none',
          className,
        )}
        value={value}
        disabled={disabled}
        maxLength={maxLength}
        pattern={pattern}
        spellCheck={false}
        autoComplete={props.autoComplete ?? 'one-time-code'}
        onFocus={(event) => {
          setFocused(true)
          place(
            Math.min(
              event.currentTarget.selectionStart ?? value.length,
              value.length,
            ),
          )
          onFocus?.(event)
        }}
        onBlur={(event) => {
          setFocused(false)
          onBlur?.(event)
        }}
        onSelect={(event) => {
          readSelection()
          onSelect?.(event)
        }}
        onChange={(event) => {
          const normalized = normalize(event.currentTarget.value)
          const nextValue = [...normalized]
            .filter((ch) => !allowed || allowed.test(ch))
            .join('')
            .slice(0, maxLength)
          update(
            nextValue,
            event.currentTarget.selectionStart ?? nextValue.length,
          )
        }}
        onPaste={(event) => {
          onPaste?.(event)
          if (event.defaultPrevented) return
          event.preventDefault()
          const text = normalize(event.clipboardData.getData('text'))
          if (!text || (allowed && !allowed.test(text))) return
          // auth.html onCodePaste: a whole code replaces everything; part of one fills from the well you are on
          if (text.length >= maxLength)
            return update(text.slice(0, maxLength), maxLength)
          const s = Math.min(
            event.currentTarget.selectionStart ?? 0,
            value.length,
          )
          const end = event.currentTarget.selectionEnd ?? s
          update(
            (value.slice(0, s) + text + value.slice(Math.max(s, end))).slice(
              0,
              maxLength,
            ),
            s + text.length,
          )
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event)
          if (
            event.defaultPrevented ||
            event.metaKey ||
            event.ctrlKey ||
            event.altKey ||
            event.nativeEvent.isComposing
          )
            return
          const s = event.currentTarget.selectionStart ?? 0,
            end = event.currentTarget.selectionEnd ?? s
          const at = Math.min(s, maxLength - 1),
            last = Math.min(value.length, maxLength - 1)
          const move = (pos: number) => {
            event.preventDefault()
            place(pos)
          }
          switch (event.key) {
            case 'ArrowLeft':
              if (event.shiftKey) return
              return move(s !== end ? s : Math.max(0, at - 1))
            case 'ArrowRight':
              if (event.shiftKey) return
              return move(
                s !== end ? Math.min(end, last) : Math.min(last, at + 1),
              )
            case 'ArrowUp':
            case 'Home':
              return move(0)
            case 'ArrowDown':
            case 'End':
              return move(last)
            case 'Backspace':
              event.preventDefault()
              if (s !== end)
                return update(value.slice(0, s) + value.slice(end), s)
              if (at < value.length)
                return update(value.slice(0, at) + value.slice(at + 1), at)
              if (at > 0)
                return update(value.slice(0, at - 1) + value.slice(at), at - 1)
              return
            case 'Delete':
              event.preventDefault()
              return update(
                value.slice(0, s) + value.slice(s !== end ? end : at + 1),
                s,
              )
            case 'Enter':
            case 'Tab':
              return
          }
          if (event.key.length !== 1) return
          event.preventDefault()
          const char = normalize(event.key)
          if (!char || (allowed && !allowed.test(char))) return
          const from = s !== end ? s : at
          update(
            (
              value.slice(0, from) +
              char +
              value.slice(s !== end ? end : at + 1)
            ).slice(0, maxLength),
            from + 1,
          )
        }}
      />
      <OTPContext.Provider value={slots}>{children}</OTPContext.Provider>
    </div>
  )
}

function InputOTPGroup({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="input-otp-group"
      className={cn('cells system-otp-group', className)}
      {...props}
    />
  )
}
function InputOTPSlot({
  index,
  className,
  ...props
}: React.ComponentProps<'div'> & { index: number }) {
  const { char, hasFakeCaret, isActive, selected, invalid, disabled } =
    React.useContext(OTPContext)[index] ?? {}
  return (
    <div
      data-slot="input-otp-slot"
      data-otp-index={index}
      data-active={isActive}
      aria-invalid={invalid || undefined}
      className={cn(
        'cell system-otp-slot',
        isActive && 'on',
        // auth.html .cell.sel, and .code.off .cell (a disabled field does not answer the pointer)
        selected && 'sel bg-[var(--on)]',
        disabled && 'bg-[var(--well)]',
        className,
      )}
      {...props}
    >
      {char}
      {hasFakeCaret ? (
        <span className="system-otp-caret" aria-hidden="true" />
      ) : null}
    </div>
  )
}
function InputOTPSeparator(props: React.ComponentProps<'div'>) {
  return (
    <div data-slot="input-otp-separator" role="separator" {...props}>
      <Minus />
    </div>
  )
}
export { InputOTP, InputOTPGroup, InputOTPSlot, InputOTPSeparator }
