export interface Room { id: string; files: string[] }
type Fetch = (url: string) => Promise<ArrayBuffer>
const TRIES = 3

export class Rooms {
  private kept = new Map<string, ArrayBuffer>()
  private going = new Map<string, Promise<ArrayBuffer | null>>()
  private had = new Set<string>()
  private failed = new Map<string, number>()
  private rooms: Room[] = []
  private held = 0
  private pumping = 0
  private over = false
  constructor(private limit: number, private rank: (id: string) => number, private get: Fetch) {}

  set(rooms: Room[]) { this.rooms = rooms }
  stop() { this.over = true; this.kept.clear(); this.held = 0 }
  private settled(u: string) { return this.had.has(u) || (this.failed.get(u) ?? 0) >= TRIES }
  has(id: string) { return this.rooms.every((r) => r.id !== id || r.files.every((u) => this.settled(u))) }
  here(files: string[]) { return files.every((u) => this.had.has(u)) }
  owing(id: string) { return this.rooms.flatMap((r) => (r.id === id ? r.files : [])).filter((u) => !this.settled(u)) }
  get coming() { return [...new Set(this.rooms.flatMap((r) => r.files))].filter((u) => !this.had.has(u)) }
  get left() { return new Set(this.rooms.flatMap((r) => r.files)).size - this.had.size }

  spent(files: string[]) { for (const u of files) { const b = this.kept.get(u); if (b) { this.held -= b.byteLength; this.kept.delete(u) } } }

  async take(u: string): Promise<ArrayBuffer> { const b = this.kept.get(u) ?? (await this.fetch(u)); if (!b) throw new Error('not to be had: ' + u); return b }

  private fetch(u: string): Promise<ArrayBuffer | null> {
    const on = this.going.get(u); if (on) return on
    const p = this.get(u).then((b) => { this.had.add(u); this.failed.delete(u); if (!this.over && !this.kept.has(u)) { this.kept.set(u, b); this.held += b.byteLength; this.trim(u) } return b }, () => { this.failed.set(u, (this.failed.get(u) ?? 0) + 1); return null }).finally(() => this.going.delete(u))
    this.going.set(u, p); return p
  }
  private trim(just: string) {
    if (this.held <= this.limit) return
    const far = new Map<string, number>(); for (const r of this.rooms) { const k = this.rank(r.id); for (const u of r.files) if (!(far.get(u)! <= k)) far.set(u, k) }
    for (const u of [...this.kept.keys()].sort((a, b) => (far.get(b) ?? 1e9) - (far.get(a) ?? 1e9))) { if (this.held <= this.limit) return; if (u === just || far.get(u)! <= 0) continue; this.held -= this.kept.get(u)!.byteLength; this.kept.delete(u) }
  }

  async bring(files: string[], onProgress: (k: number) => void = () => {}, weight: (u: string) => number = () => 1) {
    const list = [...new Set(files)], sum = list.reduce((n, u) => n + weight(u), 0) || 1; let i = 0, done = 0
    const lane = async () => { while (i < list.length && !this.over) { const u = list[i++]; while (!this.settled(u) && !this.over) if (!(await this.fetch(u))) await new Promise((r) => setTimeout(r, 400)); onProgress((done += weight(u)) / sum) } }
    await Promise.all(Array.from({ length: 8 }, lane)); onProgress(1)
  }
  next(): string | null {
    let best: string | null = null, at = Infinity
    for (const r of this.rooms) { const k = this.rank(r.id); if (k >= at) continue; const u = r.files.find((f) => !this.settled(f) && !this.going.has(f)); if (u) { best = u; at = k } }
    return best
  }
  follow(lanes = 3) {
    const lane = async () => { this.pumping++; try { for (let u = this.next(); u && !this.over; u = this.next()) if (!(await this.fetch(u))) await new Promise((r) => setTimeout(r, 1500)) } finally { this.pumping-- } }
    for (let n = this.pumping; n < lanes; n++) void lane()
  }
}
