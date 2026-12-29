/** A chance of its own, the same every time: it takes nothing from the chance the other sounds are made with. */
const own = (k: number) => () => { k = (k * 16807) % 2147483647; return k / 2147483647 }
/** Grains that run over a plate of metal, `secs` long: many small knocks, thick at first and fewer and fewer until all lie still. Reckoned, no recording; -1 to 1, quiet, and without a sound at both ends. */
export function rustle(rate: number, secs: number, chance: () => number = own(7)): Float32Array<ArrayBuffer> {
  const n = Math.ceil(rate * secs), out = new Float32Array(n), up = 1 - Math.exp((-2 * Math.PI * 2600) / rate), down = 1 - Math.exp((-2 * Math.PI * 7500) / rate); let low = 0, low2 = 0, soft = 0, most = 1e-6
  for (let i = 0; i < n; i++) {
    const a = i / n, often = 5200 * Math.exp(-2.6 * a) * Math.min(1, (a * secs) / 0.05) * Math.min(1, (0.97 - a) / 0.2), x = chance() * rate < often ? (0.3 + chance() ** 4 * 2) * (chance() < 0.5 ? -1 : 1) : 0
    low += (x - low) * up; low2 += (x - low - low2) * up; soft += (x - low - low2 - soft) * down; out[i] = soft * Math.min(1, (1 - a) / 0.02); most = Math.max(most, Math.abs(out[i]))
  }
  for (let i = 0; i < n; i++) out[i] *= 0.35 / most
  return out
}
