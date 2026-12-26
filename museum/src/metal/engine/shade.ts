/** The soft shadow of a thing where it touches what it stands on: a small picture, 0 light to 255 dark, and the rectangle it lies on, in metres. */
export interface Shade { data: Uint8Array; size: number; low: number; min: [x: number, z: number]; max: [x: number, z: number] }
const SIZE = 64, DARK = 0.72

function blur(from: Float32Array, n: number, r: number) {
  let a = from; if (r < 1) return a
  for (let pass = 0; pass < 6; pass++) {
    const b = new Float32Array(n * n), step = pass % 2 ? n : 1, line = pass % 2 ? 1 : n
    for (let l = 0; l < n; l++) { let sum = 0; for (let i = 0; i < r; i++) sum += a[l * line + i * step]; for (let i = 0; i < n; i++) { if (i + r < n) sum += a[l * line + (i + r) * step]; if (i - r - 1 >= 0) sum -= a[l * line + (i - r - 1) * step]; b[l * line + i * step] = sum / (2 * r + 1) } }
    a = b
  }
  return a
}

/** `at`: corners of triangles in metres, three numbers each, y up, as the thing stands. */
export function shadeOf(at: ArrayLike<number>): Shade | null {
  let low = Infinity; for (let i = 1; i < at.length; i += 3) low = Math.min(low, at[i]); if (!Number.isFinite(low) || at.length < 9) return null
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let i = 0; i < at.length; i += 3) { x0 = Math.min(x0, at[i]); x1 = Math.max(x1, at[i]); z0 = Math.min(z0, at[i + 2]); z1 = Math.max(z1, at[i + 2]) }
  const wide = Math.max(x1 - x0, z1 - z0), soft = Math.min(0.05, Math.max(0.006, wide * 0.09)), reach = soft * 2.5, r = Math.max(2, Math.round((SIZE * soft) / (wide + 6 * soft) / 2)), rim = 3 * r + 1, cell = Math.max(wide, 1e-4) / (SIZE - 2 * rim - 1), left = (x0 + x1) / 2 - (cell * SIZE) / 2, back = (z0 + z1) / 2 - (cell * SIZE) / 2
  const near = new Float32Array(SIZE * SIZE)
  for (let i = 0; i + 8 < at.length; i += 9) {
    if (Math.min(at[i + 1], at[i + 4], at[i + 7]) - low > reach) continue
    const side = (a: number, b: number) => Math.hypot(at[i + a] - at[i + b], at[i + a + 1] - at[i + b + 1], at[i + a + 2] - at[i + b + 2]), n = Math.min(256, Math.max(1, Math.ceil(Math.max(side(0, 3), side(3, 6), side(6, 0)) / (cell * 0.6))))
    for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
      const a = u / n, b = v / n, c = 1 - a - b, h = (at[i + 1] * a + at[i + 4] * b + at[i + 7] * c - low) / reach; if (h >= 1) continue
      const x = Math.floor((at[i] * a + at[i + 3] * b + at[i + 6] * c - left) / cell), z = Math.floor((at[i + 2] * a + at[i + 5] * b + at[i + 8] * c - back) / cell), k = z * SIZE + x; near[k] = Math.max(near[k], (1 - h) ** 2)
    }
  }
  const tight = blur(near, SIZE, Math.max(1, Math.round(r / 3))), far = blur(near, SIZE, r)
  return { data: Uint8Array.from(near, (_, i) => Math.round(255 * DARK * Math.min(1, 0.5 * tight[i] + 0.5 * far[i]))), size: SIZE, low, min: [left, back], max: [left + cell * SIZE, back + cell * SIZE] }
}
