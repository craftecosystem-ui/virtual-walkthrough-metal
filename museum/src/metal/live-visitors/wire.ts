import type { Meta, Wire } from './protocol'

type Refd = Meta & { phx_ref?: string }
type Frame = { topic: string; event: string; payload: Record<string, unknown>; ref: string | null; join_ref?: string | null }
export class Presence {
  private all = new Map<string, Refd[]>()
  state(s: unknown) { this.all.clear(); for (const [k, v] of Object.entries((s ?? {}) as Record<string, { metas?: Refd[] }>)) if (Array.isArray(v?.metas)) this.all.set(k, v.metas) }
  diff(d: unknown) {
    const { joins = {}, leaves = {} } = (d ?? {}) as Record<'joins' | 'leaves', Record<string, { metas?: Refd[] }>>
    for (const [k, v] of Object.entries(joins)) { const n = v?.metas ?? [], refs = new Set(n.map((m) => m.phx_ref)); this.all.set(k, [...(this.all.get(k) ?? []).filter((m) => !refs.has(m.phx_ref)), ...n]) }
    for (const [k, v] of Object.entries(leaves)) { const refs = new Set((v?.metas ?? []).map((m) => m.phx_ref)), rest = (this.all.get(k) ?? []).filter((m) => !refs.has(m.phx_ref)); if (rest.length) this.all.set(k, rest); else this.all.delete(k) }
  }
  get now(): ReadonlyMap<string, Meta> { return new Map([...this.all].map(([k, v]) => [k, v[v.length - 1]])) }
}

export function realtime(url: string, key: string, room: string, id: string, Socket: typeof WebSocket = WebSocket): Wire {
  const topic = `realtime:live:${room}`, at = `${url.replace(/^http/, 'ws').replace(/\/+$/, '')}/realtime/v1/websocket?apikey=${encodeURIComponent(key)}&vsn=1.0.0`
  let ws: WebSocket | null = null, ref = 0, join = '', up = false, dead = false, beat: ReturnType<typeof setInterval> | undefined, again: ReturnType<typeof setTimeout> | undefined, tries = 0, pulse = '', last: Meta | null = null, on: Parameters<Wire['open']>[0] | null = null
  const put = (event: string, payload: object, t = topic) => { const r = String(++ref); if (ws?.readyState === 1) ws.send(JSON.stringify({ topic: t, event, payload, ref: r, ...(t === topic ? { join_ref: join } : {}) })); return r }
  const drop = (s: WebSocket) => { if (s !== ws) return; ws = null; up = false; clearInterval(beat); s.onopen = s.onmessage = s.onclose = s.onerror = null; try { s.close() } catch { } if (dead) return; on?.status('lost'); again = setTimeout(connect, [1000, 2000, 5000, 10_000, 30_000][Math.min(tries++, 4)] * (0.8 + Math.random() * 0.4)) }
  function connect() {
    let s: WebSocket; try { s = new Socket(at) } catch { return on?.status('lost') }
    ws = s; const who = new Presence()
    s.onopen = () => {
      join = String(ref + 1); put('phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: id, enabled: true }, postgres_changes: [], private: false } })
      beat = setInterval(() => { if (pulse) return drop(s); pulse = put('heartbeat', {}, 'phoenix') }, 25_000); pulse = ''
    }
    s.onmessage = (ev) => {
      let m: Frame; try { m = JSON.parse(String(ev.data)) as Frame } catch { return }
      if (m.topic === 'phoenix') { if (m.ref === pulse) pulse = ''; return }
      if (m.topic !== topic || !m.payload) return
      if (m.event === 'phx_reply' && m.ref === join) { if (m.payload.status !== 'ok') return drop(s); up = true; tries = 0; on?.status('online'); if (last) put('presence', { type: 'presence', event: 'track', payload: last }) }
      else if (m.event === 'phx_error' || m.event === 'phx_close') drop(s)
      else if (m.event === 'presence_state') { who.state(m.payload); on?.presence(who.now) }
      else if (m.event === 'presence_diff') { who.diff(m.payload); on?.presence(who.now) }
      else if (m.event === 'broadcast' && typeof m.payload.event === 'string') on?.message(m.payload.event, m.payload.payload)
    }
    s.onclose = s.onerror = () => drop(s)
  }
  return {
    open: (h) => { on = h; h.status('connecting'); connect() },
    track: (m) => { const same = JSON.stringify(m) === JSON.stringify(last); last = m; if (up && !same) put('presence', { type: 'presence', event: 'track', payload: m }) },
    send: (event, payload) => { if (up) put('broadcast', { type: 'broadcast', event, payload }) },
    close: () => { dead = true; clearTimeout(again); if (up) put('phx_leave', {}); if (ws) drop(ws) },
  }
}

type Note = { id: string; meta: Meta } | { id: string; bye: true } | { id: string; hello: true } | { id: string; event: string; payload: unknown }
export function betweenTabs(room: string, id: string): Wire {
  const ch = new BroadcastChannel(`stone-live-${room}`), who = new Map<string, Meta>(); let mine: Meta = {}
  return {
    open: (on) => {
      const tell = () => on.presence(new Map(who))
      ch.onmessage = (e: MessageEvent<Note>) => { const m = e.data; if ('hello' in m) ch.postMessage({ id, meta: mine }); else if ('meta' in m) { who.set(m.id, m.meta); tell() } else if ('bye' in m) { who.delete(m.id); tell() } else on.message(m.event, m.payload) }
      setTimeout(() => { on.status('online'); ch.postMessage({ id, hello: true }) }, 0)
    },
    track: (m) => { mine = m; ch.postMessage({ id, meta: m }) }, send: (event, payload) => ch.postMessage({ id, event, payload }), close: () => { ch.postMessage({ id, bye: true }); ch.close() },
  }
}
