import { AppPage, AppPageHeader } from '@/components/app/app-page'
import { Skeleton } from '@/components/ui/skeleton'
import type { OAuthProvider } from '@/lib/api/types'

import { SettingBlock } from './setting'
import type { SettingsTab } from './settings-navigation'
import { SettingsNavigation } from './settings-sections'
import { providerLabel } from './settings-utils'

/**
 * One bar a method. With the session known, only the providers it has
 * configured are drawn, so the block keeps its height when the methods arrive.
 */
export function SignInMethodsLoading({
  providers = ['google', 'github'],
}: {
  providers?: OAuthProvider[]
}) {
  return (
    <div aria-label="Loading sign-in methods">
      {[
        ['Email code', 'method'],
        ['Password', 'password'],
        ...providers.map((provider) => [providerLabel(provider), 'provider']),
      ].map(([name, width]) => (
        <LoadingSetting key={name} title={name} bar={width} />
      ))}
    </div>
  )
}

/** A setting whose value is still loading: its name, and a bar on the value's line. */
function LoadingSetting({ title, bar }: { title?: string; bar: string }) {
  return (
    <div className="sitem">
      <div className="sitem-what">
        {title ? (
          <b>{title}</b>
        ) : (
          <span className="sk sk-lead" data-w="name">
            <Skeleton />
          </span>
        )}
        <span className="sk sk-lead" data-w={bar}>
          <Skeleton />
        </span>
      </div>
    </div>
  )
}

/** Settings before the session is known: its own list, and still rows where the section will be. */
export function SettingsLoading({ tab }: { tab: SettingsTab }) {
  return (
    <AppPage
      width="focused"
      data-surface="settings"
      className="pg-settings"
      aria-busy="true"
      aria-label="Loading app"
    >
      <AppPageHeader title="Settings" description={null} />
      <div className="set">
        <SettingsNavigation current={tab} />
        <div className="groups">
          <SettingBlock>
            {tab === 'account' ? (
              <>
                <LoadingSetting title="Name" bar="name" />
                <LoadingSetting title="Avatar" bar="provider" />
                <LoadingSetting title="Email" bar="email" />
              </>
            ) : (
              <>
                <LoadingSetting bar="email" />
                <LoadingSetting bar="email" />
              </>
            )}
          </SettingBlock>
        </div>
      </div>
    </AppPage>
  )
}
