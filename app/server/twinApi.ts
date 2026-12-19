import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin, ResolvedConfig } from 'vite'

/**
 * Tiny shared-state API so the configurator (admin) and the view-only page
 * stay in sync across devices. It runs inside both `vite` (dev) and
 * `vite preview` (serve), so it also works through a Cloudflare tunnel.
 *
 *   GET  /api/whoami  -> { admin, key? }   admin = localhost or valid key
 *   GET  /api/state   -> shared document (204 if none yet)
 *   PUT  /api/state   -> replace the document (admin only), broadcast to all
 *   GET  /api/events  -> Server-Sent Events stream of document updates
 *
 * Data lives in app/data/ (state.json + admin-key.txt).
 */
export function twinApi(): Plugin {
  let dataDir = ''
  let key = ''
  let state: string | null = null
  const clients = new Set<ServerResponse>()

  const init = (config: ResolvedConfig) => {
    dataDir = path.join(config.root, 'data')
    fs.mkdirSync(dataDir, { recursive: true })
    const keyFile = path.join(dataDir, 'admin-key.txt')
    if (fs.existsSync(keyFile)) key = fs.readFileSync(keyFile, 'utf8').trim()
    if (!key) {
      key = crypto.randomBytes(9).toString('base64url')
      fs.writeFileSync(keyFile, key)
    }
    const stateFile = path.join(dataDir, 'state.json')
    if (fs.existsSync(stateFile)) state = fs.readFileSync(stateFile, 'utf8')
  }

  const isLoopback = (req: IncomingMessage) => {
    const addr = req.socket.remoteAddress ?? ''
    const host = (req.headers.host ?? '').replace(/:\d+$/, '').toLowerCase()
    const loopAddr = addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1'
    // a tunnel (cloudflared) also connects from loopback, but with its own Host header
    const loopHost = host === 'localhost' || host === '127.0.0.1' || host === '[::1]'
    return loopAddr && loopHost
  }

  const isAdmin = (req: IncomingMessage) => {
    const given = req.headers['x-twin-key']
    if (typeof given === 'string' && given.length > 0 && safeEqual(given, key)) return true
    return isLoopback(req)
  }

  const send = (res: ServerResponse, code: number, body?: unknown) => {
    res.statusCode = code
    res.setHeader('Cache-Control', 'no-store')
    if (body === undefined) return res.end()
    res.setHeader('Content-Type', 'application/json')
    res.end(typeof body === 'string' ? body : JSON.stringify(body))
  }

  const readBody = (req: IncomingMessage) =>
    new Promise<string>((resolve, reject) => {
      let size = 0
      const chunks: Buffer[] = []
      req.on('data', (c: Buffer) => {
        size += c.length
        if (size > 2_000_000) {
          reject(new Error('too large'))
          req.destroy()
        } else chunks.push(c)
      })
      req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
      req.on('error', reject)
    })

  const handler = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const url = new URL(req.url ?? '/', 'http://local')
    if (!url.pathname.startsWith('/api/')) return next()
    try {
      if (url.pathname === '/api/whoami' && req.method === 'GET') {
        const admin = isAdmin(req)
        return send(res, 200, admin ? { admin, key } : { admin })
      }
      if (url.pathname === '/api/state' && req.method === 'GET') {
        return state ? send(res, 200, state) : send(res, 204)
      }
      if (url.pathname === '/api/state' && req.method === 'PUT') {
        if (!isAdmin(req)) return send(res, 403, { error: 'admin key required' })
        const body = await readBody(req)
        const doc = JSON.parse(body) as { items?: unknown }
        if (!doc || !Array.isArray(doc.items)) return send(res, 400, { error: 'invalid document' })
        state = JSON.stringify(doc)
        const file = path.join(dataDir, 'state.json')
        fs.writeFileSync(file + '.tmp', state)
        fs.renameSync(file + '.tmp', file)
        for (const c of clients) c.write(`data: ${state}\n\n`)
        return send(res, 200, { ok: true })
      }
      if (url.pathname === '/api/events' && req.method === 'GET') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no',
        })
        res.write(': connected\n\n')
        clients.add(res)
        const ping = setInterval(() => res.write(': ping\n\n'), 20_000)
        req.on('close', () => {
          clearInterval(ping)
          clients.delete(res)
        })
        return
      }
      return send(res, 404, { error: 'not found' })
    } catch (e) {
      return send(res, 400, { error: String((e as Error).message) })
    }
  }

  const announce = (config: ResolvedConfig, port: number | undefined) => {
    const p = port ?? '?'
    config.logger.info(
      `\n  Digital twin links\n` +
        `  ➜ Setting (admin, this PC): http://localhost:${p}/\n` +
        `  ➜ Setting from another device: http://<alamat>:${p}/?key=${key}\n` +
        `  ➜ View-only (share this):     http://<alamat>:${p}/view\n`,
    )
  }

  let resolved: ResolvedConfig
  return {
    name: 'twin-api',
    configResolved(config) {
      resolved = config
      init(config)
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => void handler(req, res, next))
      server.httpServer?.once('listening', () => announce(resolved, server.config.server.port))
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => void handler(req, res, next))
      server.httpServer?.once('listening', () => announce(resolved, server.config.preview.port))
    },
  }
}

function safeEqual(a: string, b: string) {
  const A = Buffer.from(a)
  const B = Buffer.from(b)
  return A.length === B.length && crypto.timingSafeEqual(A, B)
}
