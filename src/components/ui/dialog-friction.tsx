'use client'
import * as React from 'react'
import { Input } from '@/components/ui/input'

export type DialogFrictionProps = { typed?: string; hold?: string }
const Friction = React.createContext({
  typed: '',
  hold: '',
  value: '',
  setValue: (() => {}) as (value: string) => void,
})
export function DialogFriction({
  typed = '',
  hold = '',
  children,
}: DialogFrictionProps & { children: React.ReactNode }) {
  const [value, setValue] = React.useState('')
  return (
    <Friction.Provider value={{ typed, hold, value, setValue }}>
      {children}
    </Friction.Provider>
  )
}
export function useDialogFriction() {
  return React.useContext(Friction)
}
export function DialogTypedField() {
  const { typed, value, setValue } = useDialogFriction()
  if (!typed) return null
  return (
    <label className="field">
      <span className="label">
        Type <code className="typed">{typed}</code> to confirm
      </span>
      <Input
        type="text"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={typed}
        autoComplete="off"
        spellCheck={false}
      />
    </label>
  )
}
export function DialogHoldHint() {
  const { hold } = useDialogFriction()
  return hold ? <span className="small hold-hint">Hold to {hold}</span> : null
}
