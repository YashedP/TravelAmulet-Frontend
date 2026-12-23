'use client'

import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from '@/components/ui/input-otp'
import {
  emailCodeInputPattern,
  emailCodeLength,
  normalizeEmailCode,
} from '@/lib/auth/email-code'

type EmailCodeInputProps = {
  autoFocus?: boolean
  disabled?: boolean
  id?: string
  invalid?: boolean
  onChange: (value: string) => void
  onComplete: (value: string) => void
  value: string
}

export function EmailCodeInput({
  autoFocus,
  disabled,
  id,
  invalid,
  onChange,
  onComplete,
  value,
}: EmailCodeInputProps) {
  return (
    <div className="entry-content">
      <InputOTP
        maxLength={emailCodeLength}
        id={id}
        value={value}
        pattern={emailCodeInputPattern}
        pasteTransformer={normalizeEmailCode}
        autoComplete="one-time-code"
        autoCapitalize="characters"
        data-bwignore="true"
        inputMode="text"
        disabled={disabled}
        autoFocus={autoFocus}
        aria-invalid={invalid || undefined}
        containerClassName="w-full"
        onChange={(nextValue) => onChange(normalizeEmailCode(nextValue))}
        onComplete={(nextValue) => onComplete(normalizeEmailCode(nextValue))}
      >
        <InputOTPGroup>
          {Array.from({ length: emailCodeLength }, (_, index) => (
            <InputOTPSlot
              key={index}
              index={index}
              data-filled={Boolean(value[index])}
            />
          ))}
        </InputOTPGroup>
      </InputOTP>
    </div>
  )
}
