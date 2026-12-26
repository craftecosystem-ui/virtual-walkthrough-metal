import { docentKeys, isObj, limiter, LIVE, publicKey, readPlace, readSigned, rid, sign, signedBy, tidy, tidyName, type Claims, type Kind, type Meta, type Status, type Wire } from './protocol'

export interface Peer { id: string; x: number; y: number; z: number; yaw: number; placed: boolean; at: number; name: string; hand: boolean; joined: string | null; docent: boolean }
export interface Line { mid: string; from: string; name: string; text: string; docent: boolean }
export interface Tour { id: string; name: string; lost: boolean }
export interface View {
  status: Status; others: number
  tours: Tour[]; declined: string[]
  joined: Tour | null; following: boolean; showing: string | null; hand: boolean; muted: boolean
  leading: { group: number; hands: { id: string; name: string }[]; muted: string[] } | null; starting: boolean
  chat: Line[]; note: { key: 'live.ended' | 'live.seen'; name: string } | null
}
export interface World {
  room: string
  here(): { x: number; y: number; z: number; yaw: number } | null
  open(): string | null
  name(): string
  verify(token: string): Promise<Claims | null>
  mint(pub: string): Promise<{ token: string; exp: number } | null>
  now(): number
}
interface Known { id: string; sub: string; name: string; from: string; token: string; exp: number; key: CryptoKey; seq: number; at: number; lost: boolean }

export class LiveSession {
  readonly id = rid(12)
  peers = new Map<string, Peer>()
  view: View = { status: 'connecting', others: 0, tours: [], declined: [], joined: null, following: true, showing: null, hand: false, muted: false, leading: null, starting: false, chat: [], note: null }
  private known = new Map<string, Known>()
  private asked = new Map<string, Promise<Claims | null>>()
  private subs = new Set<() => void>()
  private sent = { x: NaN, y: NaN, z: NaN, yaw: NaN, at: -1e9 }
  private host: { tour: string; key: CryptoKey; token: string; exp: number; seq: number; at: number; focus: string | null; renewing: boolean } | null = null
  private mine: number[] = []
  private floods = limiter(8, LIVE.chatWindowMs)
  private asks = limiter(20, 60_000)
  private queue: Promise<unknown> = Promise.resolve()
  private waiting = 0
  private closed = false

  constructor(private wire: Wire, private w: World) {
    wire.open({
      status: (s) => { this.put({ status: s }); if (s === 'online') { this.track(); this.sent.at = -1e9; if (this.host) this.host.at = -1e9 } },
      presence: (all) => this.presence(all),
      message: (e, m) => { if (e === 'p') this.place(m); else if (e === 'chat') this.heard(m); else if (e === 'd' && this.waiting < 40) { this.waiting++; this.queue = this.queue.then(() => this.docent(m)).catch(() => {}).finally(() => { this.waiting-- }) } },
    })
  }
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  get = () => this.view
  private put(p: Partial<View>) { if (this.closed) return; this.view = { ...this.view, ...p }; this.subs.forEach((f) => f()) }
  close() { if (this.host) void this.say('end', {}); this.closed = true; const w = this.wire; void this.saying.then(() => w.close()); this.peers.clear() }

  private track() { const v = this.view, on = !!(v.joined || this.host); this.wire.track({ hand: v.hand, joined: v.joined?.id ?? null, docent: this.host?.tour ?? null, ...(on ? { name: this.w.name() } : {}) }) }
  private presence(all: ReadonlyMap<string, Meta>) {
    for (const id of this.peers.keys()) if (!all.has(id)) this.peers.delete(id)
    for (const [id, m] of all) {
      if (id === this.id || id.length > 32) continue
      const p = this.peers.get(id) ?? { id, x: 0, y: 0, z: 0, yaw: 0, placed: false, at: this.w.now(), name: '', hand: false, joined: null, docent: false }
      p.name = tidyName(m.name); p.hand = !!m.hand; p.joined = typeof m.joined === 'string' ? m.joined : null; p.at = this.w.now(); this.peers.set(id, p)
    }
    for (const t of this.known.values()) { const p = this.peers.get(t.from); if (p) { p.docent = true; p.name = t.name } }
    this.tally()
  }
  private tally() {
    const l = this.view.leading, tours = [...this.known.values()].map((t) => ({ id: t.id, name: t.name, lost: t.lost })), next: Partial<View> = { others: this.peers.size, tours, joined: tours.find((t) => t.id === this.view.joined?.id) ?? null }
    if (l && this.host) { const g = [...this.peers.values()].filter((p) => p.joined === this.host!.tour); next.leading = { ...l, group: g.length, hands: g.filter((p) => p.hand).map((p) => ({ id: p.id, name: p.name })) } }
    if ((Object.keys(next) as (keyof View)[]).some((k) => JSON.stringify(next[k]) !== JSON.stringify(this.view[k]))) this.put(next)
  }
  private place(m: unknown) {
    if (!isObj(m) || typeof m.id !== 'string') return
    const p = this.peers.get(m.id), at = readPlace(m); if (!p || !at || p.docent) return
    Object.assign(p, at, { placed: true, at: this.w.now() })
  }

  private async docent(raw: unknown) {
    const m = readSigned(raw); if (!m || m.from === this.id) return
    let d: Record<string, unknown>; try { const v: unknown = JSON.parse(m.d); if (!isObj(v)) return; d = v } catch { return }
    let t = this.known.get(m.tour)
    if (m.k === 'announce' && (!t || t.token !== d.token)) {
      const token = typeof d.token === 'string' ? d.token : ''; if (!token || token.length > 2048 || this.known.size > 8) return
      let ask = this.asked.get(token); if (!ask) { if (!this.asks('all', this.w.now())) return; ask = this.w.verify(token).catch(() => null); this.asked.set(token, ask); if (this.asked.size > 50) this.asked.delete(this.asked.keys().next().value as string) }
      const c = await ask; if (!c) { const forget = ask; setTimeout(() => { if (this.asked.get(token) === forget) this.asked.delete(token) }, 5000); return }
      if (c.room !== this.w.room || c.exp * 1000 < this.w.now() || (t && t.sub !== c.sub)) return
      const key = await publicKey(c.pub).catch(() => null); if (!key || !(await signedBy(key, m)) || (t && m.seq <= t.seq)) return
      const p0 = t && this.peers.get(t.from); if (p0) p0.docent = false
      t = { id: m.tour, sub: c.sub, name: tidyName(c.name), from: m.from, token, exp: c.exp, key, seq: m.seq, at: this.w.now(), lost: false }; this.known.set(m.tour, t)
      const p = this.peers.get(m.from); if (p) { p.docent = true; p.name = t.name }
      return this.tally()
    }
    if (!t || m.seq <= t.seq || (m.k !== 'announce' && m.from !== t.from) || t.exp * 1000 < this.w.now() || !(await signedBy(t.key, m))) return
    t.seq = m.seq; t.at = this.w.now(); if (t.from !== m.from) t.from = m.from; if (t.lost) { t.lost = false; this.tally() }
    const on = this.view.joined?.id === t.id
    if (m.k === 'at') { const p = this.peers.get(t.from), at = readPlace(d); if (p && at) Object.assign(p, at, { placed: true, docent: true, name: t.name, at: this.w.now() }); if (on) this.show(d.id) }
    else if (m.k === 'end') this.finish(t.id, true)
    else if (!on) return
    else if (m.k === 'focus') this.show(d.id)
    else if (m.k === 'mute') { if (d.id === this.id) this.put({ muted: !!d.on }) }
    else if (m.k === 'lower') { if (d.id === this.id && this.view.hand) { this.raise(false); this.put({ note: { key: 'live.seen', name: t.name } }) } }
    else if (m.k === 'chat' && typeof d.text === 'string') this.line({ mid: String(d.mid).slice(0, 16), from: t.from, name: t.name, text: tidy(d.text), docent: true })
  }
  private show(id: unknown) { const showing = typeof id === 'string' ? id.slice(0, 100) : null; if (showing !== this.view.showing) this.put({ showing }) }
  private finish(id: string, say: boolean) {
    const t = this.known.get(id); if (!t) return
    const p = this.peers.get(t.from); if (p) p.docent = false
    this.known.delete(id); if (this.view.joined?.id === id) { this.leave(); if (say) this.put({ note: { key: 'live.ended', name: t.name } }) } this.tally()
  }
  join(id: string) { const t = this.known.get(id); if (!t || this.host) return; this.put({ joined: { id, name: t.name, lost: t.lost }, following: true, chat: [], showing: null, muted: false, hand: false, note: null }); this.track() }
  leave() { this.put({ joined: null, chat: [], showing: null, hand: false, muted: false }); this.track() }
  decline(id: string) { this.put({ declined: [...this.view.declined, id] }) }
  follow(on: boolean) { if (this.view.joined && this.view.following !== on) this.put({ following: on }) }
  raise(on: boolean) { this.put({ hand: on }); this.track() }
  unnote() { this.put({ note: null }) }
  leader(): Peer | null { const v = this.view, t = v.joined && v.following ? this.known.get(v.joined.id) : null, p = t && !t.lost ? this.peers.get(t.from) : null; return p?.placed ? p : null }

  private line(l: Line) { if (!l.text || this.view.chat.some((c) => c.mid === l.mid && c.from === l.from)) return; this.put({ chat: [...this.view.chat, l].slice(-LIVE.chatKept) }) }
  private heard(m: unknown) {
    if (!isObj(m) || typeof m.from !== 'string' || typeof m.text !== 'string') return
    const tour = this.host?.tour ?? this.view.joined?.id, p = this.peers.get(m.from)
    if (!tour || m.tour !== tour || !p || p.docent || this.view.leading?.muted.includes(p.id) || !this.floods(p.id, this.w.now())) return
    this.line({ mid: String(m.mid).slice(0, 16), from: p.id, name: p.name, text: tidy(m.text), docent: false })
  }
  talk(raw: string): boolean {
    const text = tidy(raw), now = this.w.now(), tour = this.host?.tour ?? this.view.joined?.id; if (!text || !tour) return true
    if (this.view.muted && !this.host) return false
    this.mine = this.mine.filter((t) => now - t < LIVE.chatWindowMs); if (this.mine.length >= LIVE.chatBurst || (this.mine.length && now - this.mine[this.mine.length - 1] < LIVE.chatEveryMs)) return false
    this.mine.push(now); const mid = rid(8)
    if (this.host) void this.say('chat', { mid, text }); else this.wire.send('chat', { tour, mid, from: this.id, text })
    this.line({ mid, from: this.id, name: this.w.name(), text, docent: !!this.host }); return true
  }

  async lead(): Promise<boolean> {
    if (this.host || this.view.starting || this.view.status !== 'online') return false
    this.put({ starting: true })
    try {
      const { key, pub } = await docentKeys(), m = await this.w.mint(pub); if (!m || this.closed) return false
      if (this.view.joined) this.leave()
      this.host = { tour: rid(12), key, token: m.token, exp: m.exp, seq: this.w.now(), at: -1e9, focus: null, renewing: false }
      this.put({ leading: { group: 0, hands: [], muted: [] }, chat: [], note: null }); this.track(); this.sent.at = -1e9; await this.announce(); return true
    } catch { return false } finally { this.put({ starting: false }) }
  }
  async stop() { if (!this.host) return; await this.say('end', {}); this.host = null; this.put({ leading: null, chat: [] }); this.track() }
  silence(id: string, on: boolean) { const l = this.view.leading; if (!l) return; this.put({ leading: { ...l, muted: on ? [...l.muted.filter((x) => x !== id), id] : l.muted.filter((x) => x !== id) } }); void this.say('mute', { id, on }) }
  seen(id: string) { void this.say('lower', { id }) }
  private saying: Promise<unknown> = Promise.resolve()
  private say(k: Kind, data: object): Promise<unknown> {
    const h = this.host; if (!h) return Promise.resolve()
    return (this.saying = this.saying.then(async () => this.wire.send('d', await sign(h.key, { tour: h.tour, from: this.id, seq: ++h.seq, t: this.w.now(), k, d: JSON.stringify(data) }))).catch(() => {}))
  }
  private async announce() { const h = this.host; if (!h) return; h.at = this.w.now(); await this.say('announce', { token: h.token }) }
  private async renew() {
    const h = this.host; if (!h || h.renewing) return; h.renewing = true
    try { const { key, pub } = await docentKeys(), m = await this.w.mint(pub); if (m && this.host === h) { h.key = key; h.token = m.token; h.exp = m.exp; await this.announce() } } catch { } finally { h.renewing = false }
  }

  tick() {
    if (this.closed || this.view.status !== 'online') return
    const now = this.w.now(), at = this.w.here(), h = this.host
    if (at) {
      const s = this.sent, moved = !(Math.hypot(at.x - s.x, at.z - s.z) < 0.05 && Math.abs(at.y - s.y) < 0.5 && Math.abs(at.yaw - s.yaw) < 0.04)
      if (now - s.at >= (moved ? LIVE.posMs : LIVE.idleMs)) { this.sent = { ...at, at: now }; const q = { x: Math.round(at.x * 100) / 100, z: Math.round(at.z * 100) / 100, y: Math.round(at.yaw * 100) / 100, h: Math.round(at.y * 100) / 100 }; if (h) void this.say('at', h.focus ? { ...q, id: h.focus } : q); else this.wire.send('p', { id: this.id, ...q }) }
    }
    if (h) { if (now - h.at >= LIVE.announceMs) { void this.announce(); if (h.exp * 1000 - now < 600_000) void this.renew() } const o = this.w.open(); if (o !== h.focus) { h.focus = o; void this.say('focus', o ? { id: o } : {}) } }
    for (const p of this.peers.values()) if (p.placed && now - p.at > LIVE.staleMs) p.placed = false
    for (const t of [...this.known.values()]) { if (now - t.at > LIVE.goneMs || t.exp * 1000 < now) this.finish(t.id, true); else if (!t.lost && (now - t.at > LIVE.lostMs || !this.peers.has(t.from))) { t.lost = true; this.tally() } }
  }
}
