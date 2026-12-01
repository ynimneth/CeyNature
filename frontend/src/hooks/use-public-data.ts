import { useEffect, useState } from 'react'

export function usePublicData<T>(loader: (signal: AbortSignal) => Promise<T>, dependencies: readonly unknown[] = []) {
  const [state, setState] = useState<{ data?: T; loading: boolean; error?: string }>({ loading: true })

  useEffect(() => {
    const controller = new AbortController()
    // The state transition is intentional: it marks a dependency change while the request is pending.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState({ loading: true })
    loader(controller.signal).then((data) => setState({ data, loading: false })).catch((error: unknown) => {
      if (!controller.signal.aborted) setState({ loading: false, error: error instanceof Error ? error.message : 'The content service is unavailable.' })
    })
    return () => controller.abort()
    // The caller owns the stable loader and dependency list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencies)

  return state
}
