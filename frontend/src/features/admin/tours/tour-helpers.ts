import { useEffect, useState } from 'react'
import { AuthApiError } from '../../../services/auth-api'
import { useAuth } from '../../auth/AuthContext'

const confirmedNavigation = new WeakSet<MouseEvent>()

const button = 'workspace-button inline-flex min-h-11 items-center justify-center rounded border bg-white px-3 py-2 text-sm font-semibold text-forest focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest disabled:cursor-not-allowed disabled:border-stone-300 disabled:bg-stone-100 disabled:text-stone-600'
export const action = button + ' border-forest/70 hover:bg-forest/5 active:bg-forest/10'
export const primary = button + ' workspace-primary border-forest hover:bg-[#E8F0E8] active:bg-[#DCE9DC]'
export const panel = 'workspace-panel min-w-0 rounded-lg border border-forest/15 bg-white p-4 sm:p-5'
export const input = 'form-control min-w-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-forest'
export const formatDate = (value: string) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
export function useTourRequest<T>(request: (signal: AbortSignal) => Promise<T>) {
  const { refresh } = useAuth()
  const [result, setResult] = useState<{ request: typeof request; data?: T; error?: string }>()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    request(controller.signal).then(data => {
      if (!controller.signal.aborted) setResult({ request, data })
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return
      if (error instanceof AuthApiError && error.status === 401) refresh()
      else setResult({ request, error: tourMessage(error) })
    })
    return () => controller.abort()
  }, [attempt, refresh, request])
  const current = result?.request === request ? result : undefined
  return { data: current?.data, error: current?.error, retry: () => { setResult(undefined); setAttempt(value => value + 1) } }
}

export function tourMessage(error: unknown) {
  return error instanceof AuthApiError ? error.message : 'Could not connect to the tour service. Try again.'
}

export function useUnsavedChanges(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    const confirmLinks = (event: MouseEvent) => {
      if (event.defaultPrevented || !(event.target instanceof Element)) return
      const link = event.target.closest<HTMLAnchorElement>('a[href]')
      if (!link || link.getAttribute('href')?.startsWith('#') || confirmedNavigation.has(event)) return
      confirmedNavigation.add(event)
      if (!window.confirm('Leave without saving your changes?')) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    window.addEventListener('beforeunload', beforeUnload)
    document.addEventListener('click', confirmLinks, true)
    return () => {
      window.removeEventListener('beforeunload', beforeUnload)
      document.removeEventListener('click', confirmLinks, true)
    }
  }, [dirty])
}
