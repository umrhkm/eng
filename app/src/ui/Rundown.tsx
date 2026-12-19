import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { STEPS, namesFor, norm } from '../schedule'
import { useCurrentStep } from '../useStep'

const fly = (detail: { x: number; z: number; dist: number }) => window.dispatchEvent(new CustomEvent('twin-fly', { detail }))

/** Event rundown: pick a step to highlight the people involved and look at the spot. */
export function RundownPanel() {
  const role = useStore((s) => s.role)
  const mode = useStore((s) => s.mode)
  const items = useStore((s) => s.items)
  const active = useStore((s) => s.activeStep)
  const viewStep = useStore((s) => s.viewStep)
  const setActive = useStore((s) => s.setActiveStep)
  const setView = useStore((s) => s.setViewStep)
  const current = useCurrentStep()
  const [open, setOpen] = useState(true)
  const listRef = useRef<HTMLOListElement>(null)

  // name -> seat, for the people chips
  const seats = useMemo(() => {
    const m = new Map<string, { x: number; z: number }>()
    for (const it of items) if (it.label) m.set(norm(it.label), { x: it.x, z: it.z })
    return m
  }, [items])
  const seatOf = (person: string) => {
    for (const n of namesFor(person)) {
      const s = seats.get(n)
      if (s) return s
    }
    return null
  }

  const go = (i: number) => {
    if (role === 'admin') setActive(i)
    else setView(i)
    if (i >= 0 && mode !== 'walk') fly(STEPS[i].focus)
  }

  // viewers following live: move the camera when the admin moves on
  const following = role === 'viewer' && viewStep === null
  useEffect(() => {
    if (following && active >= 0 && useStore.getState().mode !== 'walk') fly(STEPS[active].focus)
  }, [following, active])

  useEffect(() => {
    listRef.current?.querySelector('.step.cur')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [current])

  if (!open)
    return (
      <button className="rundown-tab" onClick={() => setOpen(true)}>
        Rangkaian acara{current >= 0 ? ` · ${current + 1}/${STEPS.length}` : ''}
      </button>
    )

  return (
    <aside className="rundown">
      <div className="rd-head">
        <h3>Rangkaian acara</h3>
        <button className="x" onClick={() => setOpen(false)} title="Sembunyikan">
          ×
        </button>
      </div>
      {role === 'viewer' && (
        <div className="rd-live">
          {following ? (
            <span>● Mengikuti acara langsung</span>
          ) : (
            <button onClick={() => setView(null)}>Ikuti acara langsung</button>
          )}
        </div>
      )}
      <ol className="steps" ref={listRef}>
        {STEPS.map((st, i) => (
          <li key={i} className={`step${i === current ? ' cur' : ''}${i === active ? ' live' : ''}`}>
            <button className="step-btn" onClick={() => go(i === current && role === 'admin' ? -1 : i)}>
              <span className="num">{i + 1}</span>
              <span className="ttl">{st.title}</span>
              {i === active && <span className="badge">LIVE</span>}
            </button>
            {i === current && (
              <div className="step-body">
                <p>{st.detail}</p>
                {st.people.length > 0 && (
                  <div className="chips">
                    {st.people.map((p) => {
                      const s = seatOf(p)
                      return (
                        <button
                          key={p}
                          className={s ? 'chip' : 'chip off'}
                          title={s ? 'Lihat tempat duduknya' : 'Belum ada kursi dengan nama ini'}
                          onClick={() => s && mode !== 'walk' && fly({ x: s.x, z: s.z, dist: 4.5 })}
                        >
                          {p}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
      <div className="rd-nav">
        <button disabled={current <= 0} onClick={() => go(current - 1)}>
          ‹ Sebelumnya
        </button>
        <button disabled={current >= STEPS.length - 1} onClick={() => go(current + 1)}>
          {current < 0 ? 'Mulai ›' : 'Berikutnya ›'}
        </button>
      </div>
      {role === 'admin' && <p className="muted">Langkah yang Anda pilih ditampilkan sebagai LIVE di halaman tampilan.</p>}
    </aside>
  )
}
