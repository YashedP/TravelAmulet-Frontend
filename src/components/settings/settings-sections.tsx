'use client'

import { Select } from '@/components/ui/select'
import { onPoint, onPress } from '@/lib/press'
import { useChoice } from '@/lib/use-choice'

import {
  settingsSections,
  settingsTabUrl,
  type SettingsTab,
} from './settings-navigation'

/**
 * Settings' own list of sections: beside the page where there is room, a
 * select above it where there is not.
 */
export function SettingsNavigation({
  current,
  onOpen,
  onWarm,
}: {
  current: SettingsTab
  onOpen?: (tab: SettingsTab) => void
  /** Reads a section ahead, once the mouse rests on its name. */
  onWarm?: (tab: SettingsTab) => void
}) {
  const [shown, choose] = useChoice(current)
  const open = (tab: SettingsTab) => {
    if (onOpen) choose(tab, () => onOpen(tab))
  }
  return (
    <>
      <nav className="snav" aria-label="Settings sections">
        {settingsSections.map(({ tab, label }) => (
          <a
            key={tab}
            href={settingsTabUrl(tab)}
            aria-current={tab === shown ? 'page' : undefined}
            draggable={false}
            {...onPress(() => open(tab))}
            {...onPoint(() => onWarm?.(tab))}
          >
            {label}
          </a>
        ))}
      </nav>
      <div className="snav-select">
        <Select
          id="settings-section"
          aria-label="Settings section"
          value={shown}
          disabled={!onOpen}
          onChange={(event) => open(event.target.value as SettingsTab)}
        >
          {settingsSections.map(({ tab, label }) => (
            <option key={tab} value={tab}>
              {label}
            </option>
          ))}
        </Select>
      </div>
    </>
  )
}
