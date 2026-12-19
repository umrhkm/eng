import { useRef, useState } from 'react'
import { useStore, type Mode } from '../store'
import { CATALOG, PARTITION_PANELS, type FurnitureType, type Item } from '../layout'
import { viewCenter } from '../scene/Scene'
import { RundownPanel } from './Rundown'

const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: 'walk', label: 'Jalan-jalan', hint: 'Mode orang pertama' },
  { id: 'orbit', label: 'Lihat', hint: 'Putar & zoom ruangan' },
  { id: 'setting', label: 'Setting', hint: 'Atur layout meja & kursi' },
]

const deg = (r: number) => ((Math.round((r * 180) / Math.PI) % 360) + 360) % 360

export function Hud() {
  const mode = useStore((s) => s.mode)
  const setMode = useStore((s) => s.setMode)
  const tod = useStore((s) => s.timeOfDay)
  const setTod = useStore((s) => s.setTimeOfDay)
  const quality = useStore((s) => s.quality)
  const setQuality = useStore((s) => s.setQuality)
  const locked = useStore((s) => s.locked)
  const role = useStore((s) => s.role)
  const sync = useStore((s) => s.sync)
  const showLabels = useStore((s) => s.showLabels)
  const setShowLabels = useStore((s) => s.setShowLabels)
  const modes = role === 'admin' ? MODES : MODES.filter((m) => m.id !== 'setting')
  const syncText: Record<string, string> = {
    local: 'Lokal',
    connecting: 'Menyambung…',
    live: role === 'admin' ? 'Tersinkron' : 'Live',
    offline: 'Offline',
    readonly: 'Hanya lihat',
  }

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">◐</span>
          <div>
            <div className="brand-title">Dialogi Signature</div>
            <div className="brand-sub">
              {role === 'admin' ? 'Digital twin · setting' : 'Digital twin · tampilan'}{' '}
              <span className={`sync ${sync}`} title="Status sinkron dengan server">
                ● {syncText[sync]}
              </span>
            </div>
          </div>
        </div>
        <nav className="seg" aria-label="Mode">
          {modes.map((m) => (
            <button key={m.id} className={mode === m.id ? 'on' : ''} onClick={() => setMode(m.id)} title={m.hint}>
              {m.label}
            </button>
          ))}
        </nav>
        <div className="seg small">
          <button className={tod === 'day' ? 'on' : ''} onClick={() => setTod('day')}>
            Siang
          </button>
          <button className={tod === 'night' ? 'on' : ''} onClick={() => setTod('night')}>
            Malam
          </button>
          <span className="sep" />
          <button className={showLabels ? 'on' : ''} onClick={() => setShowLabels(!showLabels)} title="Tampilkan nama di kursi">
            Nama
          </button>
          <span className="sep" />
          <button className={quality === 'high' ? 'on' : ''} onClick={() => setQuality('high')} title="Bayangan, AO, bloom">
            HQ
          </button>
          <button className={quality === 'low' ? 'on' : ''} onClick={() => setQuality('low')} title="Lebih ringan untuk laptop">
            Ringan
          </button>
        </div>
      </header>

      {mode === 'walk' && !locked && (
        <div className="walk-card">
          <h2>Jalan-jalan di dalam ruangan</h2>
          <ul>
            <li>
              <kbd>W</kbd>
              <kbd>A</kbd>
              <kbd>S</kbd>
              <kbd>D</kbd> bergerak · <kbd>Shift</kbd> lari
            </li>
            <li>Gerakkan mouse untuk melihat sekeliling</li>
            {role === 'admin' && <li>Arahkan titik tengah ke kaca sekat atau pintu kisi (hidden door) di lorong lalu klik untuk buka/tutup</li>}
            <li>
              <kbd>Esc</kbd> untuk berhenti
            </li>
          </ul>
          <button className="primary" onClick={() => window.dispatchEvent(new Event('twin-request-lock'))}>
            Mulai berjalan
          </button>
        </div>
      )}
      {mode === 'walk' && locked && <div className="crosshair" />}

      {mode === 'orbit' && (
        <div className="hint">Seret untuk memutar · klik kanan/dua jari untuk geser · scroll untuk zoom</div>
      )}

      {mode === 'setting' && role === 'admin' && <SettingPanel />}
      {role === 'admin' && <PartitionDock />}
      {!(mode === 'walk' && locked) && <RundownPanel />}
    </>
  )
}

function PartitionDock() {
  const partitions = useStore((s) => s.partitions)
  const doors = useStore((s) => s.doors)
  const toggle = useStore((s) => s.togglePartition)
  const toggleDoor = useStore((s) => s.toggleDoor)
  const setAll = useStore((s) => s.setAllPartitions)
  const mode = useStore((s) => s.mode)
  const locked = useStore((s) => s.locked)
  if (mode === 'walk' && locked) return null
  const anyOpen = partitions.some((p) => p > 0.5)
  return (
    <div className="dock">
      <span className="dock-label">Kaca sekat</span>
      {PARTITION_PANELS.map((_, i) => (
        <button key={i} className={partitions[i] > 0.5 ? 'pill on' : 'pill'} onClick={() => toggle(i)} title={`Panel ${i + 1} (utara → selatan)`}>
          {i + 1}
        </button>
      ))}
      <button className="pill wide" onClick={() => setAll(!anyOpen)}>
        {anyOpen ? 'Tutup semua' : 'Buka semua'}
      </button>
      <span className="sep" />
      <span className="dock-label">Hidden door</span>
      {['Barat', 'Timur'].map((l, i) => (
        <button key={l} className={doors[i] > 0.5 ? 'pill wide on' : 'pill wide'} onClick={() => toggleDoor(i)}>
          {l}
        </button>
      ))}
    </div>
  )
}

function SettingPanel() {
  const items = useStore((s) => s.items)
  const selected = useStore((s) => s.selected)
  const add = useStore((s) => s.addItem)
  const rotate = useStore((s) => s.rotateSelected)
  const dup = useStore((s) => s.duplicateSelected)
  const remove = useStore((s) => s.removeSelected)
  const select = useStore((s) => s.select)
  const selectAll = useStore((s) => s.selectAll)
  const snap = useStore((s) => s.snap)
  const setSnap = useStore((s) => s.setSnap)
  const topView = useStore((s) => s.topView)
  const setTopView = useStore((s) => s.setTopView)
  const reset = useStore((s) => s.resetLayout)
  const importLayout = useStore((s) => s.importLayout)
  const partitions = useStore((s) => s.partitions)
  const doors = useStore((s) => s.doors)
  const setLabel = useStore((s) => s.setLabel)
  const fileRef = useRef<HTMLInputElement>(null)
  const selItems = items.filter((i) => selected.includes(i.id))
  const sel = selItems.length === 1 ? selItems[0] : null

  const counts = items.reduce<Record<string, number>>((a, i) => ((a[i.type] = (a[i.type] ?? 0) + 1), a), {})
  const seats = items.filter((i) => i.type.startsWith('chair') || i.type === 'lounge-chair').length

  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ version: 2, items, partitions, doors }, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'layout-dialogi.json'
    a.click()
    URL.revokeObjectURL(a.href)
  }
  const onImport = async (f: File | undefined) => {
    if (!f) return
    try {
      const data = JSON.parse(await f.text()) as { items: Item[]; partitions?: number[]; doors?: number[] }
      const ok = Array.isArray(data.items) && data.items.every((i) => i && typeof i.x === 'number' && typeof i.z === 'number' && i.type in CATALOG)
      if (!ok) throw new Error('format')
      importLayout(data.items, data.partitions, data.doors)
    } catch {
      alert('File layout tidak valid.')
    }
  }

  return (
    <aside className="panel">
      <section>
        <h3>Tambah furnitur</h3>
        <div className="grid">
          {(Object.keys(CATALOG) as FurnitureType[]).map((t) => (
            <button key={t} onClick={() => add(t, +viewCenter.x.toFixed(2), +viewCenter.z.toFixed(2))}>
              {CATALOG[t].label}
              <small>{counts[t] ?? 0}</small>
            </button>
          ))}
        </div>
        <p className="muted">Sofa abu-abu bersifat tetap (tidak bisa dipindah).</p>
      </section>

      <section>
        <h3>Pilihan</h3>
        {selItems.length ? (
          <>
            {sel ? (
              <>
                <div className="sel-name">{CATALOG[sel.type].label}</div>
                <div className="muted">
                  x {sel.x.toFixed(2)} m · z {sel.z.toFixed(2)} m · {deg(sel.rot)}°
                </div>
                {CATALOG[sel.type].seat && (
                  <label className="field">
                    <span>Nama yang duduk</span>
                    <input
                      key={sel.id}
                      defaultValue={sel.label ?? ''}
                      placeholder="mis. Om Agus"
                      onChange={(e) => setLabel(sel.id, e.target.value)}
                      onKeyDown={(e) => e.stopPropagation()}
                    />
                  </label>
                )}
              </>
            ) : (
              <>
                <div className="sel-name">{selItems.length} item terpilih</div>
                <div className="muted">
                  {Object.entries(
                    selItems.reduce<Record<string, number>>((a, i) => ((a[CATALOG[i.type].label] = (a[CATALOG[i.type].label] ?? 0) + 1), a), {}),
                  )
                    .map(([k, v]) => `${v}× ${k}`)
                    .join(' · ')}
                </div>
              </>
            )}
            <div className="row">
              <button onClick={() => rotate(Math.PI / 12)}>⟲ 15°</button>
              <button onClick={() => rotate(-Math.PI / 12)}>⟳ 15°</button>
              <button onClick={() => rotate(Math.PI / 2)}>90°</button>
            </div>
            <div className="row">
              <button onClick={() => dup()}>Duplikat</button>
              <button className="danger" onClick={() => remove()}>
                Hapus
              </button>
              <button onClick={() => select([])}>Batal pilih</button>
            </div>
          </>
        ) : (
          <p className="muted">
            Klik meja/kursi lalu seret. <b>Shift/Ctrl + klik</b> untuk menambah ke pilihan, <b>Shift + seret</b> di area kosong untuk memilih banyak sekaligus, lalu seret salah satunya untuk memindahkan semuanya.
          </p>
        )}
        <div className="row">
          <button onClick={() => selectAll()}>Pilih semua</button>
        </div>
      </section>

      <NamesSection />
      <ShareSection />

      <section>
        <h3>Tampilan & data</h3>
        <label className="check">
          <input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} /> Snap 5 cm
        </label>
        <label className="check">
          <input type="checkbox" checked={topView} onChange={(e) => setTopView(e.target.checked)} /> Tampak atas (denah)
        </label>
        <div className="row">
          <button onClick={exportJson}>Ekspor JSON</button>
          <button onClick={() => fileRef.current?.click()}>Impor</button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => onImport(e.target.files?.[0])} />
        </div>
        <button
          className="danger full"
          onClick={() => {
            if (confirm('Kembalikan layout ke susunan awal?')) reset()
          }}
        >
          Reset layout
        </button>
        <p className="muted">
          {items.length} item · {seats} kursi · tersimpan otomatis
        </p>
      </section>

      <section className="keys">
        <h3>Pintasan</h3>
        <p>
          <kbd>Shift</kbd>+seret pilih area · <kbd>Ctrl</kbd>+<kbd>A</kbd> pilih semua · <kbd>Q</kbd>/<kbd>E</kbd> putar 15° (<kbd>Shift</kbd> 90°) · <kbd>R</kbd> 90° · panah geser · <kbd>Ctrl</kbd>+<kbd>D</kbd> duplikat ·{' '}
          <kbd>Del</kbd> hapus · klik kaca sekat / hidden door untuk buka/tutup
        </p>
      </section>
    </aside>
  )
}

function NamesSection() {
  const items = useStore((s) => s.items)
  const select = useStore((s) => s.select)
  const [q, setQ] = useState('')
  const named = items
    .filter((i) => i.label)
    .filter((i) => !q || i.label!.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.label!.localeCompare(b.label!))
  const emptySeats = items.filter((i) => CATALOG[i.type].seat && !i.label).length
  return (
    <section>
      <h3>Nama di kursi ({items.filter((i) => i.label).length})</h3>
      <input className="search" placeholder="Cari nama…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.stopPropagation()} />
      <div className="names">
        {named.map((i) => (
          <button
            key={i.id}
            onClick={() => {
              select([i.id])
              window.dispatchEvent(new CustomEvent('twin-fly', { detail: { x: i.x, z: i.z, dist: 5 } }))
            }}
          >
            {i.label}
          </button>
        ))}
      </div>
      <p className="muted">{emptySeats} tempat duduk belum bernama. Pilih kursi lalu isi kolom “Nama yang duduk”. Untuk sofa, pakai “Penanda duduk sofa”.</p>
    </section>
  )
}

function ShareSection() {
  const key = useStore((s) => s.adminKey)
  const sync = useStore((s) => s.sync)
  const [copied, setCopied] = useState('')
  const origin = location.origin
  const view = `${origin}/view`
  const admin = key ? `${origin}/?key=${key}` : ''
  const copy = (t: string, what: string) => {
    void navigator.clipboard?.writeText(t)
    setCopied(what)
    setTimeout(() => setCopied(''), 1500)
  }
  return (
    <section>
      <h3>Bagikan</h3>
      {sync === 'local' || sync === 'offline' ? (
        <p className="muted">Server tidak terhubung. Jalankan lewat npm run dev / serve agar halaman tampilan bisa mengikuti.</p>
      ) : (
        <>
          <div className="row">
            <button onClick={() => copy(view, 'view')}>{copied === 'view' ? 'Tersalin ✓' : 'Salin link tampilan'}</button>
            {admin && <button onClick={() => copy(admin, 'admin')}>{copied === 'admin' ? 'Tersalin ✓' : 'Salin link setting'}</button>}
          </div>
          <p className="muted">
            Link tampilan (/view) hanya bisa melihat & jalan-jalan dan ikut berubah saat Anda mengatur di sini. Link setting berisi kunci admin, jangan dibagikan sembarangan. Jika dibuka lewat alamat lain (IP/tunnel), ganti “{location.host}”.
          </p>
        </>
      )}
    </section>
  )
}
