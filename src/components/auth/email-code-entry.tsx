'use client'
import { Check } from 'lucide-react'

import { useEffect, useRef, useState } from 'react'

import { AuthFormError } from '@/components/auth/auth-form-error'
import { EmailCodeInput } from '@/components/auth/email-code-input'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { emailChallengeTiming } from '@/lib/auth/email-code'
import { emailCodeSchema } from '@/lib/forms/schema'

type EmailCodeEntryProps = {
  resultStatus?: 'idle' | 'done' | 'error'
  code: string
  codeError?: string
  expiresAt: string
  failedAttempts: number
  formError?: string
  hasCsrfToken: boolean
  inputId: string
  isSending: boolean
  isVerifying: boolean
  sentAt: number
  onCodeChange: (code: string) => void
  onResend: () => void
  onSecondaryAction: () => void
  onVerify: (code: string) => void
  /** `panel`: auth.html's entry panel (expiry and resend on one line). `dialog`: overlays.html's
   * "Confirm it is you" window (expiry over a full-width resend, centred). */
  variant?: 'panel' | 'dialog'
}

export function EmailCodeEntry({
  resultStatus = 'idle',
  code,
  codeError,
  expiresAt,
  failedAttempts,
  formError,
  hasCsrfToken,
  inputId,
  isSending,
  isVerifying,
  sentAt,
  onCodeChange,
  onResend,
  onSecondaryAction,
  onVerify,
  variant = 'panel',
}: EmailCodeEntryProps) {
  const inDialog = variant === 'dialog'
  const [now, setNow] = useState(() => Date.now())
  const [validationError, setValidationError] = useState<string>()
  const submittedCodeRef = useRef<string | undefined>(undefined)
  const wasSending = useRef(isSending)
  // when the last code had been sent as another one was asked for
  const [resentFrom, setResentFrom] = useState<number>()
  const timing = emailChallengeTiming({
    expiresAt,
    failedAttempts,
    now,
    sentAt,
  })
  const terminal = timing.expired || timing.exhausted
  const terminalError = timing.exhausted
    ? 'Too many incorrect attempts. Send another code to continue.'
    : timing.expired
      ? 'This email code has expired.'
      : undefined
  const displayedError = terminalError ?? validationError ?? codeError
  const busy = isSending || isVerifying || resultStatus === 'done'
  const canResend = hasCsrfToken && timing.resendInSeconds === 0 && !busy
  const statusMessage = terminal
    ? 'Send another code to continue.'
    : isVerifying
      ? 'Verifying...'
      : `Expires in ${formatDuration(timing.expiresInSeconds)}.`

  // The countdown is for the eye. Out loud only sending is said here; errors
  // and the code running out have their own alert.
  const announced = isSending
    ? 'Sending another code.'
    : resentFrom !== undefined && sentAt !== resentFrom
      ? 'Another code was sent.'
      : ''

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1_000)

    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => {
    if (code.length < 8 && !isVerifying) {
      submittedCodeRef.current = undefined
    }
  }, [code, isVerifying])

  useEffect(() => {
    if (code === '' && (codeError || formError) && !busy && !terminal) {
      document.getElementById(inputId)?.focus()
    }
  }, [busy, code, codeError, formError, inputId, terminal])

  useEffect(() => {
    if (wasSending.current && !isSending && !busy && !terminal) {
      document.getElementById(inputId)?.focus()
    }
    wasSending.current = isSending
  }, [busy, inputId, isSending, terminal])

  function submitCode(candidateCode: string) {
    if (!hasCsrfToken || terminal || busy) {
      return
    }

    const parsed = emailCodeSchema.safeParse({ code: candidateCode })
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message)
      return
    }

    if (submittedCodeRef.current === parsed.data.code) {
      return
    }

    submittedCodeRef.current = parsed.data.code
    setValidationError(undefined)
    onVerify(parsed.data.code)
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        submitCode(code)
      }}
      noValidate
    >
      <FieldGroup
        className={inDialog ? 'gap-3' : 'gap-4'}
        data-verifying={isVerifying}
      >
        <Field
          data-invalid={Boolean(displayedError)}
          className="w-full data-[invalid=true]:text-foreground"
        >
          <FieldLabel htmlFor={inputId} className="sr-only">
            Email code
          </FieldLabel>
          <EmailCodeInput
            id={inputId}
            value={code}
            invalid={Boolean(displayedError)}
            disabled={busy || terminal}
            autoFocus
            onChange={(value) => {
              setValidationError(undefined)
              onCodeChange(value)
            }}
            onComplete={submitCode}
          />
          <FieldError
            className={inDialog ? 'justify-center' : undefined}
            errors={displayedError ? [{ message: displayedError }] : undefined}
          />
        </Field>

        <div className={inDialog ? 'grid justify-items-center gap-1' : 'meta'}>
          <span className="small">{statusMessage}</span>
          <span className="sr-only" role="status">
            {announced}
          </span>
          <Button
            type="button"
            variant="ghost"
            size={inDialog ? 'default' : 'sm'}
            className={inDialog ? 'w-full' : undefined}
            disabled={!canResend}
            status={isSending ? 'pending' : 'idle'}
            onClick={() => {
              setValidationError(undefined)
              setResentFrom(sentAt)
              onResend()
            }}
          >
            {isSending
              ? 'Sending...'
              : timing.resendInSeconds > 0
                ? `Send again in ${timing.resendInSeconds}s`
                : 'Send another code'}
          </Button>
        </div>

        <Button
          type="submit"
          className="w-full"
          disabled={!hasCsrfToken || busy || terminal}
          status={
            resultStatus === 'done'
              ? 'done'
              : isVerifying
                ? 'pending'
                : displayedError || formError || resultStatus === 'error'
                  ? 'error'
                  : 'idle'
          }
          doneLabel={
            <>
              <Check aria-hidden="true" />
              Continue
            </>
          }
        >
          Continue
        </Button>
        <div className="entry-content">
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            disabled={busy}
            onClick={onSecondaryAction}
          >
            Back
          </Button>
        </div>

        {/* a window has no room to spare for an error that is not there */}
        {(!inDialog || formError) && (
          <div>
            <AuthFormError message={formError} />
          </div>
        )}
      </FieldGroup>
    </form>
  )
}

function formatDuration(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60

  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}
