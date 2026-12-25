'use client'

import { useId, useState } from 'react'

import { useAsk } from './use-ask'

/** The box itself. Whoever shows it holds the words. */
export function AskBox({
  label = 'Where do you want to go?',
  error,
  onCancel,
  ...ask
}: Parameters<typeof useAsk>[0] & {
  label?: string
  error?: string
  /** Closes a box that was opened over a question. */
  onCancel?: () => void
}) {
  const { form, field, empty } = useAsk(ask)
  const errorId = useId()
  const problem = empty ? 'Write a question first.' : error
  return (
    <form
      className="ta-ask"
      {...form}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.nativeEvent.isComposing)
          onCancel?.()
      }}
    >
      <textarea
        aria-label={label}
        aria-invalid={problem ? true : undefined}
        aria-describedby={problem ? errorId : undefined}
        placeholder="Where, when, and what matters to you"
        // for a browser that does not know `field-sizing: content`
        rows={Math.min(7, Math.max(2, Math.ceil(ask.value.length / 45)))}
        {...field}
      />
      {problem && (
        <p id={errorId} role="alert">
          {problem}
        </p>
      )}
      <div className="ta-ask-foot">
        {onCancel && (
          <button type="button" className="ta-back" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button className="ta-button" type="submit">
          Ask
        </button>
      </div>
    </form>
  )
}

/** A box for a new question. */
export function Ask({
  start = '',
  error,
}: {
  /** A question to change, instead of an empty box. */
  start?: string
  error?: string
}) {
  const [question, setQuestion] = useState(start)
  return <AskBox value={question} onChange={setQuestion} error={error} />
}

/** After the last place, where a reader has nothing else to do. */
export function AskSomethingElse() {
  return (
    <section className="ta-else">
      <h2 className="ta-h">Ask something else</h2>
      <Ask />
    </section>
  )
}
