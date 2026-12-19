import { useStore } from './store'
import { CATALOG, type Item } from './layout'

// Keeps the layout in sync between the configurator (admin) and the
// view-only page through the small API in server/twinApi.ts.

interface SharedDoc {
  clientId?: string
  items: Item[]
  partitions?: number[]
  doors?: number[]
  activeStep?: number
  updatedAt?: number
}

const KEY_STORE = 'twin-admin-key'
const clientId = Math.random().toString(36).slice(2)

/** /view (or ?view) opens the look-and-walk page. */
export const wantsViewer = /\/view\/?$/.test(location.pathname) || new URLSearchParams(location.search).has('view')

function takeKeyFromUrl() {
  const params = new URLSearchParams(location.search)
  const k = params.get('key')
  if (k) {
    localStorage.setItem(KEY_STORE, k)
    params.delete('key')
    const q = params.toString()
    history.replaceState(null, '', location.pathname + (q ? `?${q}` : '') + location.hash)
  }
  return localStorage.getItem(KEY_STORE) ?? ''
}

let applyingRemote = false

function validItems(x: unknown): x is Item[] {
  return Array.isArray(x) && x.every((i) => i && typeof i.id === 'string' && typeof i.x === 'number' && typeof i.z === 'number' && i.type in CATALOG)
}

function apply(doc: SharedDoc) {
  if (!validItems(doc.items)) return
  const st = useStore.getState()
  applyingRemote = true
  const ids = new Set(doc.items.map((i) => i.id))
  useStore.setState({
    items: doc.items,
    partitions: Array.isArray(doc.partitions) && doc.partitions.length === st.partitions.length ? doc.partitions : st.partitions,
    doors: Array.isArray(doc.doors) && doc.doors.length === st.doors.length ? doc.doors : st.doors,
    activeStep: typeof doc.activeStep === 'number' ? doc.activeStep : st.activeStep,
    selected: st.selected.filter((id) => ids.has(id)),
  })
  applyingRemote = false
}

let pushTimer = 0
let key = ''

async function push() {
  const s = useStore.getState()
  const doc: SharedDoc = {
    clientId,
    items: s.items,
    partitions: s.partitions,
    doors: s.doors,
    activeStep: s.activeStep,
    updatedAt: Date.now(),
  }
  try {
    const r = await fetch('/api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-twin-key': key },
      body: JSON.stringify(doc),
    })
    useStore.setState({ sync: r.ok ? 'live' : r.status === 403 ? 'readonly' : 'offline' })
  } catch {
    useStore.setState({ sync: 'offline' })
  }
}

export async function startSync() {
  key = takeKeyFromUrl()
  useStore.setState({ sync: 'connecting', role: wantsViewer ? 'viewer' : 'admin' })

  let admin = false
  try {
    const who = await fetch('/api/whoami', { headers: { 'x-twin-key': key } })
    if (!who.ok) throw new Error()
    const w = (await who.json()) as { admin: boolean; key?: string }
    admin = w.admin
    if (w.key) useStore.setState({ adminKey: w.key })
  } catch {
    // no API (e.g. static hosting): work locally
    useStore.setState({ sync: 'local' })
    if (wantsViewer && useStore.getState().mode === 'setting') useStore.getState().setMode('orbit')
    return
  }

  // someone without admin rights always gets the view-only page
  const role = wantsViewer || !admin ? 'viewer' : 'admin'
  useStore.setState({ role })
  if (role === 'viewer' && useStore.getState().mode === 'setting') useStore.setState({ mode: 'orbit', selected: [] })

  try {
    const r = await fetch('/api/state', { cache: 'no-store' })
    if (r.status === 200) apply((await r.json()) as SharedDoc)
    else if (role === 'admin') await push()
  } catch {
    /* ignore, events will catch up */
  }

  const es = new EventSource('/api/events')
  es.onopen = () => useStore.setState({ sync: 'live' })
  es.onerror = () => useStore.setState({ sync: 'connecting' })
  es.onmessage = (e) => {
    try {
      const doc = JSON.parse(e.data) as SharedDoc
      if (doc.clientId === clientId) return
      apply(doc)
    } catch {
      /* ignore malformed */
    }
  }

  if (role === 'admin') {
    useStore.subscribe((s, prev) => {
      if (applyingRemote) return
      if (s.items === prev.items && s.partitions === prev.partitions && s.doors === prev.doors && s.activeStep === prev.activeStep) return
      clearTimeout(pushTimer)
      pushTimer = window.setTimeout(push, 250)
    })
  }
}
