import { useMemo } from 'react'
import { useStore } from './store'
import { STEPS, namesFor, norm } from './schedule'

/** The rundown step on screen: the viewer's own pick, else the admin's live step. */
export function useCurrentStep() {
  const active = useStore((s) => s.activeStep)
  const view = useStore((s) => s.viewStep)
  const role = useStore((s) => s.role)
  const idx = role === 'viewer' && view !== null ? view : active
  return idx >= 0 && idx < STEPS.length ? idx : -1
}

/** Lower-cased labels to highlight for the current step. */
export function useHighlightNames() {
  const idx = useCurrentStep()
  return useMemo(() => {
    const set = new Set<string>()
    if (idx < 0) return set
    for (const p of STEPS[idx].people) for (const n of namesFor(p)) set.add(n)
    return set
  }, [idx])
}

export { norm }
