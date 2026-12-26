/** The outermost points of a shape: enough of them to seat it by whatever turn it is given. 200 directions all round, which misses the true end of a coin by some hundredths of a millimetre, and `also`, the directions of the turns it really gets, which miss nothing. */
export function outermost(position: ArrayLike<number>, also: readonly (readonly number[])[] = [], round = 200): number[][] {
  const golden = Math.PI * (3 - Math.sqrt(5)), all = [...Array.from({ length: round }, (_, i) => { const y = 1 - (2 * i + 1) / round, r = Math.sqrt(1 - y * y); return [Math.cos(i * golden) * r, y, Math.sin(i * golden) * r] }), ...also.flatMap((d) => [d, d.map((v) => -v)])], best = all.map(() => ({ v: -Infinity, i: 0 }))
  for (let i = 0; i < position.length; i += 3) { const x = position[i], y = position[i + 1], z = position[i + 2]; for (let k = 0; k < all.length; k++) { const d = all[k], v = x * d[0] + y * d[1] + z * d[2]; if (v > best[k].v) { best[k].v = v; best[k].i = i } } }
  return position.length ? [...new Set(best.map((b) => b.i))].sort((a, b) => a - b).map((i) => [position[i], position[i + 1], position[i + 2]]) : []
}
