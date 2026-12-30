'use client'

import React, { createContext, useContext, useEffect, useMemo } from 'react'

interface ApplicationContextValue {
  applicationId: string
  setFieldBusy: (fieldId: string, busy: boolean) => void
}

const ApplicationContext = createContext<ApplicationContextValue | null>(null)

interface ApplicationContextProviderProps {
  applicationId: string
  setFieldBusy: (fieldId: string, busy: boolean) => void
  children: React.ReactNode
}

export const ApplicationContextProvider = ({
  applicationId,
  setFieldBusy,
  children,
}: ApplicationContextProviderProps) => {
  const value = useMemo(
    () => ({ applicationId, setFieldBusy }),
    [applicationId, setFieldBusy],
  )
  return (
    <ApplicationContext.Provider value={value}>
      {children}
    </ApplicationContext.Provider>
  )
}

const useApplicationContext = (hookName: string): ApplicationContextValue => {
  const ctx = useContext(ApplicationContext)
  if (!ctx) {
    throw new Error(
      `${hookName} must be used inside an ApplicationContextProvider`,
    )
  }
  return ctx
}

export const useApplicationId = (): string =>
  useApplicationContext('useApplicationId').applicationId

/**
 * Tells the shell that this field is busy, which disables navigation. The
 * field stops counting as busy when it unmounts.
 */
export const useReportFieldBusy = (fieldId: string, busy: boolean): void => {
  const { setFieldBusy } = useApplicationContext('useReportFieldBusy')

  useEffect(() => {
    setFieldBusy(fieldId, busy)
    return () => setFieldBusy(fieldId, false)
  }, [fieldId, busy, setFieldBusy])
}
