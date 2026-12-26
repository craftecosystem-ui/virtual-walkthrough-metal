import type { AnalyticsEvent } from '../api/client'
import { secureRandomId } from './ids'

export interface Batch {
  id: string
  events: AnalyticsEvent[]
}

export interface Transport {
  send(batch: Batch): Promise<unknown>
  beacon(batch: Batch): boolean
}

export const MAX_BATCH = 200
export const MAX_QUEUE = 2000

export function newBatchId(c: Partial<Crypto> | undefined = globalThis.crypto): string {
  const id = secureRandomId(c)
  if (id) return id
  const bytes = new Uint8Array(16)
  for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function createOutbox(transport: Transport, newId: () => string = newBatchId) {
  let queue: AnalyticsEvent[] = []
  let retry: Batch[] = []
  let busy = false

  const held = () => retry.reduce((n, b) => n + b.events.length, queue.length)
  const seal = (): Batch => ({ id: newId(), events: queue.splice(0, MAX_BATCH) })

  async function attempt(batch: Batch) {
    try {
      await transport.send(batch)
    } catch (err) {
      const status = (err as { status?: number } | null)?.status ?? 0
      if (status >= 400 && status < 500 && status !== 429) return
      retry.push(batch)
    }
  }

  return {
    push(ev: AnalyticsEvent) {
      while (held() >= MAX_QUEUE) {
        if (queue.length) queue.shift()
        else retry.shift()
      }
      queue.push(ev)
    },

    flush() {
      if (busy) return
      const batch = retry.shift() ?? (queue.length ? seal() : undefined)
      if (!batch) return
      busy = true
      void attempt(batch).finally(() => {
        busy = false
      })
    },

    flushAll() {
      const batches = retry.splice(0)
      while (queue.length) batches.push(seal())
      for (const batch of batches) {
        let taken = false
        try {
          taken = transport.beacon(batch)
        } catch {
        }
        if (!taken) void attempt(batch)
      }
    },

    clear() {
      queue = []
      retry = []
    },

    stats: () => ({ queued: queue.length, awaitingRetry: retry.length, held: held() }),
  }
}
