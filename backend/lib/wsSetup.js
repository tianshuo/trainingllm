import { WebSocketServer, WebSocket } from 'ws'

const adminClients = new Set()

// Store in globalThis so the TypeScript ws.ts module can access the same set
const globalStore = globalThis
if (!globalStore.__trainingLLM_adminClients) {
  globalStore.__trainingLLM_adminClients = adminClients
}

export function setupWebSocket(server) {
  if (globalStore.__trainingLLM_wss) return

  const wss = new WebSocketServer({ server, path: '/ws/admin' })
  globalStore.__trainingLLM_wss = wss

  wss.on('connection', (ws) => {
    globalStore.__trainingLLM_adminClients.add(ws)
    ws.on('close', () => globalStore.__trainingLLM_adminClients.delete(ws))
    ws.on('error', () => globalStore.__trainingLLM_adminClients.delete(ws))
  })

  console.log('  ✓   WebSocket ready on /ws/admin')
}
