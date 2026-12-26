/**
 * Which pictures one machine of several makes. `open` tells the size of every picture that is not kept yet; the largest goes first, always to the share that has the least so far.
 * Every machine reckons this for itself and comes to the same, so each picture is made exactly once.
 */
export function mine(open, k, n) {
  if (!(Number.isInteger(k) && Number.isInteger(n) && k >= 1 && k <= n)) throw new Error('--share=<which>/<of how many> is expected')
  const load = Array(n).fill(0), out = new Set()
  for (const [print, size] of [...open].sort(([a, x], [b, y]) => y - x || (a < b ? -1 : 1))) { const at = load.indexOf(Math.min(...load)); load[at] += size + 1; if (at === k - 1) out.add(print) }
  return out
}
