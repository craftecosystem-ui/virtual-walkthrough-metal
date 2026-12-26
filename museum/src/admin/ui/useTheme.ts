import { useLayoutEffect, useSyncExternalStore } from 'react'
import { getThemePref, setThemePref, startThemeController, subscribeTheme, type ThemePref } from '../theme'

export function useThemePref(): [ThemePref, (p: ThemePref) => void] {
  const p = useSyncExternalStore(subscribeTheme, getThemePref, () => 'system' as ThemePref)
  return [p, setThemePref]
}

export function useThemeController() {
  useLayoutEffect(() => startThemeController(), [])
}
