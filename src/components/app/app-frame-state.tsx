'use client'

import * as React from 'react'

type AppFrameState = {
  /** Under 1000px the sidebar is a drawer over the page. */
  isMobile: boolean
  openMobile: boolean
  setOpenMobile: (open: boolean) => void
}

const AppFrameContext = React.createContext<AppFrameState | null>(null)

export function useAppFrame() {
  const context = React.useContext(AppFrameContext)
  if (!context) throw new Error('useAppFrame must be used within AppFrame.')
  return context
}

export function AppFrameProvider({ children }: { children: React.ReactNode }) {
  const [openMobile, setOpenMobile] = React.useState(false)
  const [isMobile, setIsMobile] = React.useState(false)
  React.useEffect(() => {
    const media = window.matchMedia('(max-width: 1000px)')
    const sync = () => {
      setIsMobile(media.matches)
      if (!media.matches) setOpenMobile(false)
    }
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])
  const value = React.useMemo(
    () => ({ isMobile, openMobile, setOpenMobile }),
    [isMobile, openMobile],
  )
  return (
    <AppFrameContext.Provider value={value}>
      {children}
    </AppFrameContext.Provider>
  )
}
