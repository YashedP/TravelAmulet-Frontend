import { Button } from '@/components/ui/button'
import { oauthStartPaths } from '@/lib/api/auth'
import type { SessionPublicConfig } from '@/lib/api/types'

type OAuthButtonsProps = {
  publicConfig: SessionPublicConfig
  helperText?: string
}

export function OAuthButtons({ publicConfig, helperText }: OAuthButtonsProps) {
  const providers = [
    publicConfig.google_oauth_enabled
      ? {
          label: 'Continue with Google',
          href: oauthStartPaths.google,
        }
      : null,
    publicConfig.github_oauth_enabled
      ? {
          label: 'Continue with GitHub',
          href: oauthStartPaths.github,
        }
      : null,
  ].filter((provider) => provider !== null)

  if (!providers.length) {
    return null
  }

  return (
    <div className="oauth">
      {providers.map((provider) => (
        <Button key={provider.href} asChild variant="secondary">
          <a href={provider.href}>{provider.label}</a>
        </Button>
      ))}
      {helperText && (
        <p className="text-center text-xs text-muted-foreground">
          {helperText}
        </p>
      )}
    </div>
  )
}
