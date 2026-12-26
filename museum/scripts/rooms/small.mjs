import sharp from 'sharp'

const GREY = 86, COLOUR = 92
const pictureOf = async (w, h, channels, fill, quality, effort) => {
  const data = Buffer.alloc(w * h * channels); fill(data)
  return sharp(data, { raw: { width: w, height: h, channels } }).avif({ quality, effort, chromaSubsampling: '4:4:4' }).toBuffer()
}
const sheet = (levels, take, quality, effort) => {
  const w = levels[0].w, h = levels.reduce((s, l) => s + l.h, 0), n = take.length
  return pictureOf(w, h, n, (out) => {
    let y0 = 0
    for (const l of levels) {
      for (let y = 0; y < l.h; y++) for (let x = 0; x < w; x++) { const i = (y * l.w + Math.min(l.w - 1, x)) * 4, o = ((y0 + y) * w + x) * n; for (let c = 0; c < n; c++) out[o + c] = l.data[i + take[c]] }
      y0 += l.h
    }
  }, quality, effort)
}

const file = (kind, parts) => {
  const pieces = []; let at = 0
  const head = { kind, parts: parts.map((p) => ({ w: p.w, h: p.h, ...(p.one && { one: true }), pictures: p.pictures.map((b) => { const r = [at, b.length]; pieces.push(b); at += b.length; return r }) })) }
  let text = Buffer.from(JSON.stringify(head)); text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)])
  const size = Buffer.alloc(4); size.writeUInt32LE(text.length); return Buffer.concat([size, text, ...pieces])
}

export const KINDS = { colour: [[0, 1, 2]], cut: [[0, 1, 2], [3]], normal: [[0], [1]], rm: [[1], [2]] }

export const steps = (levels) => {
  const even = (k) => levels[k] && levels[k].w % 4 === 0 && levels[k].h % 4 === 0, much = levels[0].w * levels[0].h
  return (much > 1048576 ? [0, 1, 2] : much >= 1048576 ? [0, 1] : [0]).filter((k) => k === 0 || even(k))
}
export const stepOf = async (kind, levels, k, last, alpha = false, effort = 5) => {
  const takes = KINDS[alpha ? 'cut' : kind], part = last ? levels.slice(k) : [levels[k]], quality = kind === 'colour' ? COLOUR : GREY
  const cut = async (p, one) => ({ w: p[0].w, h: p[0].h, one, pictures: await Promise.all(takes.map((t) => sheet(p, t, quality, effort))) })
  if (last && k === 0 && part.length > 1) return file(kind, [await cut([part[0]], true), await cut(part.slice(1), false)])
  return file(kind, [await cut(part, !last)])
}
