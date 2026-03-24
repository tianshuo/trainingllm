// @ts-check
import http from 'http'
import path from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'
import { createServer as createViteServer } from 'vite'
import next from 'next'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PORT = process.env.PORT || 3000

dotenv.config({ path: path.resolve(__dirname, '../.env') })

// Expose stable paths to API routes regardless of cwd
process.env.COURSES_DIR = path.resolve(__dirname, '../courses')
process.env.DATA_DIR = path.resolve(__dirname, '../data')

async function start() {
  // Create HTTP server immediately so Vite can attach its HMR WebSocket to it
  let handler = (_req, res) => res.end('Starting…')
  const httpServer = http.createServer((req, res) => handler(req, res))
  await new Promise((resolve) => httpServer.listen(PORT, resolve))
  console.log(`  ⏳  Initializing on http://localhost:${PORT}`)

  // Set up WebSocket for admin real-time updates
  const { setupWebSocket } = await import('./lib/wsSetup.js')
  setupWebSocket(httpServer)

  // Vite in middleware mode — HMR WebSocket attaches to the same httpServer
  const vite = await createViteServer({
    root: path.resolve(__dirname, '../frontend'),
    server: {
      middlewareMode: true,
      hmr: { server: httpServer },
    },
    appType: 'spa',
  })

  // Next.js — handles /api/* only, no pages
  const app = next({ dev: true, dir: __dirname })
  const nextHandle = app.getRequestHandler()
  await app.prepare()

  // Route: API → Next.js; everything else (incl. HMR) → Vite
  handler = (req, res) => {
    const url = req.url ?? '/'
    if (url.startsWith('/api/') || url.startsWith('/_next/')) {
      nextHandle(req, res)
    } else {
      vite.middlewares(req, res, (err) => {
        if (err) { res.statusCode = 500; res.end(err.message) }
        else nextHandle(req, res)
      })
    }
  }

  console.log(`  ✓   App ready → http://localhost:${PORT}\n`)
}

start().catch((err) => { console.error(err); process.exit(1) })
