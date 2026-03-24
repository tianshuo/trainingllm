import { WebSocket } from 'ws'

const globalStore = globalThis as any

export function broadcast(data: Record<string, unknown>) {
  const clients: Set<WebSocket> | undefined = globalStore.__trainingLLM_adminClients
  if (!clients) return

  const msg = JSON.stringify(data)
  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(msg)
    }
  }
}
