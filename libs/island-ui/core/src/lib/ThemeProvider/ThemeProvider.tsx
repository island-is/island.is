import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react'

import { THEME_ATTRIBUTE, THEME_STORAGE_KEY, ThemeMode } from './themeScript'

interface ThemeContextValue {
  mode: ThemeMode
  resolvedMode: Exclude<ThemeMode, 'system'>
  setMode: (mode: ThemeMode) => void
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined)

const prefersDark = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-color-scheme: dark)').matches

const resolve = (mode: ThemeMode): Exclude<ThemeMode, 'system'> =>
  mode === 'system' ? (prefersDark() ? 'dark' : 'light') : mode

interface ThemeProviderProps {
  children: ReactNode
  defaultMode?: ThemeMode
}

export const ThemeProvider = ({
  children,
  defaultMode = 'system',
}: ThemeProviderProps) => {
  const [mode, setModeState] = useState<ThemeMode>(defaultMode)
  const [resolvedMode, setResolvedMode] =
    useState<Exclude<ThemeMode, 'system'>>('light')

  useEffect(() => {
    let stored: ThemeMode | null = null
    try {
      stored = localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode | null
    } catch {
      stored = null
    }
    const initial = stored ?? defaultMode
    setModeState(initial)
    setResolvedMode(resolve(initial))
    document.documentElement.setAttribute(THEME_ATTRIBUTE, initial)
  }, [defaultMode])

  useEffect(() => {
    if (mode !== 'system') {
      return
    }
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => setResolvedMode(prefersDark() ? 'dark' : 'light')
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [mode])

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next)
    setResolvedMode(resolve(next))
    document.documentElement.setAttribute(THEME_ATTRIBUTE, next)
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {
      return
    }
  }, [])

  return (
    <ThemeContext.Provider value={{ mode, resolvedMode, setMode }}>
      {children}
    </ThemeContext.Provider>
  )
}

export const useThemeMode = () => {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useThemeMode must be used within a ThemeProvider')
  }
  return context
}
