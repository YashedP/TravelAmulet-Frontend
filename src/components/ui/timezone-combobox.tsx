'use client'

import * as React from 'react'
import { Check, Search } from 'lucide-react'

import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  buildTimezoneOptions,
  filterTimezoneOptions,
  prioritizeTimezoneOptions,
} from '@/lib/timezones'
import { cn } from '@/lib/utils'

type Props = {
  id: string
  value: string
  onValueChange: (value: string) => void
  onBlur?: () => void
  disabled?: boolean
  'aria-label'?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}

export function TimezoneCombobox({
  id,
  value,
  onValueChange,
  onBlur,
  disabled,
  'aria-label': ariaLabel,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
}: Props) {
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const [activeIndex, setActiveIndex] = React.useState(0)
  // The row the keys are on takes a focused option's look; pointing only hovers.
  const [keyed, setKeyed] = React.useState(false)
  const [options, setOptions] = React.useState(buildTimezoneOptions)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const listId = `${id}-timezone-list`
  const searchId = `${id}-timezone-search`
  const detectedValue = React.useMemo(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    [],
  )
  const prioritizedOptions = React.useMemo(
    () => prioritizeTimezoneOptions(options, value, detectedValue),
    [detectedValue, options, value],
  )
  const filteredOptions = React.useMemo(
    () => filterTimezoneOptions(prioritizedOptions, query),
    [prioritizedOptions, query],
  )
  const selectedOption = options.find((option) => option.value === value)
  const activeOption = filteredOptions[activeIndex]

  React.useEffect(() => {
    if (!open) return

    const frame = requestAnimationFrame(() => inputRef.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [open])

  React.useEffect(() => {
    if (!open || !activeOption) return
    document
      .getElementById(optionId(id, activeOption.value))
      ?.scrollIntoView?.({ block: 'nearest' })
  }, [activeOption, id, open])

  function select(nextValue: string) {
    onValueChange(nextValue)
    setOpen(false)
    setQuery('')
    onBlur?.()
  }

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      const refreshedOptions = buildTimezoneOptions()
      setOptions(refreshedOptions)
      const refreshedPrioritizedOptions = prioritizeTimezoneOptions(
        refreshedOptions,
        value,
        detectedValue,
      )
      const selectedIndex = refreshedPrioritizedOptions.findIndex(
        (option) => option.value === value,
      )
      setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0)
    } else {
      setQuery('')
      onBlur?.()
    }
    setKeyed(false)
    setOpen(nextOpen)
  }

  function handleSearchKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setKeyed(true)
      setActiveIndex((current) =>
        filteredOptions.length === 0
          ? 0
          : Math.min(current + 1, filteredOptions.length - 1),
      )
      return
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setKeyed(true)
      setActiveIndex((current) => Math.max(current - 1, 0))
      return
    }

    if (event.key === 'Enter' && activeOption) {
      event.preventDefault()
      select(activeOption.value)
      return
    }

    if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
    }
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          aria-haspopup="listbox"
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-controls={listId}
          aria-describedby={ariaDescribedBy}
          disabled={disabled}
          className={cn('select pick', ariaInvalid && 'is-invalid')}
        >
          <span>{selectedOption?.value ?? 'Choose a timezone'}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="list max-w-[calc(100vw-16px)] min-w-(--radix-popover-trigger-width) p-0"
      >
        <label className="search sticky top-0 z-1 max-w-none bg-popover p-1.5">
          <Search aria-hidden="true" className="top-4 left-4" />
          <Input
            ref={inputRef}
            id={searchId}
            role="combobox"
            aria-label="Search timezones"
            aria-invalid={ariaInvalid}
            aria-describedby={ariaDescribedBy}
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={listId}
            aria-activedescendant={
              activeOption ? optionId(id, activeOption.value) : undefined
            }
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setActiveIndex(0)
              setKeyed(true)
            }}
            onKeyDown={handleSearchKeyDown}
            placeholder="Search city, country, offset, or timezone"
            autoComplete="off"
          />
        </label>
        <div
          id={listId}
          role="listbox"
          aria-label="Timezones"
          className="px-1.5 pb-1.5"
        >
          {filteredOptions.length === 0 ? (
            <p className="small flex h-7.5 items-center px-2.5">
              No timezones match that search.
            </p>
          ) : (
            filteredOptions.map((option, index) => (
              <button
                key={option.value}
                id={optionId(id, option.value)}
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={option.value === value}
                onMouseMove={() => {
                  setActiveIndex(index)
                  setKeyed(false)
                }}
                onClick={() => select(option.value)}
                className={cn(keyed && index === activeIndex && 'bg-secondary')}
              >
                <span>
                  {option.value}
                  {option.isAlias ? ' · Alias' : ''}{' '}
                  <span className="small">{option.label}</span>
                </span>
                <Check aria-hidden="true" />
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}

function optionId(comboboxId: string, value: string) {
  return `${comboboxId}-timezone-${value.replace(/[^a-zA-Z0-9_-]/g, '-')}`
}
