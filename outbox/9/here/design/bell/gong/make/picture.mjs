import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const [, , copy, out] = process.argv, at = (f) => import(pathToFileURL(`${copy}/src/metal/${f}`))
const { Sand, lie } = await at('world/figures.ts'), { RISE, noteAt } = await at('sound/tuning.ts'), N = 380, W = N * 4, H = N * 2, b = Buffer.alloc(W * H * 3, 18)
RISE.forEach((ring, i) => { const l = new Sand(66 * noteAt(ring.y)).lines(); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = ((x + .5) / N - .5) * 9, Z = ((y + .5) / N - .5) * 9, r = Math.hypot(X, Z), k = lie(l, 1, r, Math.atan2(X, -Z)), p = r > 1.6 && r < 4.4 ? 1 : 0, o = (((i >> 2) * N + y) * W + (i % 4) * N + x) * 3; b[o] = p * (58 + 170 * k) + 14; b[o + 1] = p * (54 + 130 * k) + 14; b[o + 2] = p * (58 + 75 * k) + 14 } })
writeFileSync(out, Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), b]))
