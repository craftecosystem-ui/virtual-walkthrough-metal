import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { isMainThread, parentPort, threadId, Worker, workerData } from 'node:worker_threads'
import { createDefaultContainer, read, write } from 'ktx-parse'
import * as THREE from 'three'

const here = path.dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url)
const TAG = 'v2_50_final_snapshot', FROM = `https://raw.githubusercontent.com/BinomialLLC/basis_universal/${TAG}/webgl/encoder/build/`
const SUMS = { 'basis_encoder.js': '9244d4b6b277ab4f2b4a411e6b19e9e6fdf15a1df0b0da171c4b4b542019d888', 'basis_encoder.wasm': '360b23bb28f9fe08e7078dfaaed7a3eaef3966e659942bab7137d99fa5291cc5' }
const HOLD = process.env.BASIS_DIR ?? path.join(here, '../../node_modules/.cache/basis')

export const sha = (b) => createHash('sha256').update(b).digest('hex')
export const half = THREE.DataUtils.toHalfFloat, full = THREE.DataUtils.fromHalfFloat

/** The address is asked again a few times when it is busy: one such answer must not cost a room. */
async function fetched(url) {
  for (let k = 0; ; k++) {
    let last; try { const r = await fetch(url); if (r.ok) return Buffer.from(await r.arrayBuffer()); last = r.status; if (r.status < 500 && r.status !== 429) k = 9 } catch (e) { last = e.message }
    if (k >= 6) throw new Error(`${url.split('/').pop()}: ${last}`); await new Promise((f) => setTimeout(f, 1000 * 2 ** k))
  }
}
let ready = null
export const basis = () => (ready ??= (async () => {
  fs.mkdirSync(HOLD, { recursive: true })
  for (const [name, sum] of Object.entries(SUMS)) {
    const at = path.join(HOLD, name)
    if (!fs.existsSync(at)) { const b = await fetched(FROM + name), own = `${at}.${process.pid}-${threadId}`; fs.writeFileSync(own, b); fs.renameSync(own, at) } // several hands fetch it at once: nobody may see half of it
    if (sum && sha(fs.readFileSync(at)) !== sum) throw new Error(`${name} is not the file this was written for`)
  }
  const m = { exports: {} }, src = fs.readFileSync(path.join(HOLD, 'basis_encoder.js'), 'utf8')
  new Function('module', 'exports', 'require', '__dirname', '__filename', `${src}\n;module.exports = typeof BASIS !== "undefined" ? BASIS : module.exports`)(m, m.exports, require, HOLD, path.join(HOLD, 'basis_encoder.js'))
  const B = await m.exports({ wasmBinary: fs.readFileSync(path.join(HOLD, 'basis_encoder.wasm')), print: () => {}, printErr: () => {} })
  B.initializeBasis()
  return B
})())

const encode = (B, set, room) => {
  const enc = new B.BasisEncoder()
  try {
    enc.setCreateKTX2File(true); enc.setKTX2UASTCSupercompression(false); enc.setMipGen(false); enc.setYFlip(false)
    set(enc)
    const out = new Uint8Array(room + 65536), n = enc.encode(out)
    if (!n) throw new Error('the encoder gave nothing back')
    return read(out.slice(0, n))
  } finally { enc.delete() }
}

const strip = async ({ kind, data, w, h, srgb, level }) => {
  const B = await basis(), room = Math.ceil(w / 4) * Math.ceil(h / 4) * 16
  const c = kind === 'hdr'
    ? encode(B, (e) => { e.setPerceptual(false); if (!e.setSliceSourceImageHDR(0, new Uint8Array(data.buffer, data.byteOffset, data.byteLength), w, h, B.hdr_image_type.cHITRGBAHalfFloat.value, false, 1)) throw new Error('source refused'); e.setFormatMode(B.basis_tex_format.cUASTC_HDR_4x4.value); e.setUASTCHDRQualityLevel(level) }, room)
    : encode(B, (e) => { e.setPerceptual(srgb); e.setKTX2AndBasisSRGBTransferFunc(srgb); if (!e.setSliceSourceImage(0, data, w, h, B.ldr_image_type.cRGBA32.value)) throw new Error('source refused'); e.setFormatMode(B.basis_tex_format.cUASTC_LDR_4x4.value); e.setPackUASTCFlags(level) }, room)
  return { data: c.levels[0].levelData.slice(), head: { vkFormat: c.vkFormat, typeSize: c.typeSize, dataFormatDescriptor: c.dataFormatDescriptor } }
}

if (!isMainThread && workerData?.packer) parentPort.on('message', async ({ n, job }) => { try { const r = await strip(job); parentPort.postMessage({ n, r }, [r.data.buffer]) } catch (e) { parentPort.postMessage({ n, bad: String(e?.message ?? e) }) } })

const HANDS = Math.max(1, Number(process.env.PACK_HANDS ?? 2)), hands = [], queue = []
let count = 0
const feed = (hand) => { const q = queue.shift(); hand.now = q ?? null; if (!q) { hand.w.unref(); return } hand.w.ref(); hand.w.postMessage({ n: q.n, job: q.job }, [q.job.data.buffer]) }
const give = (job) => new Promise((yes, no) => {
  queue.push({ n: count++, job, yes, no })
  const idle = hands.find((x) => !x.now)
  if (idle) feed(idle)
  else if (hands.length < HANDS) {
    const hand = { w: new Worker(new URL(import.meta.url), { workerData: { packer: true } }), now: null }; hands.push(hand)
    hand.w.on('message', ({ r, bad }) => { const q = hand.now; if (bad) q.no(new Error(bad)); else q.yes(r); feed(hand) }); hand.w.on('error', (e) => { hand.now?.no(e); throw e }); feed(hand)
  }
})

const ROWS = 512
const whole = async (kind, w, h, slice, srgb, level) => {
  const all = []
  for (let y = 0; y < h; y += ROWS) { const n = Math.min(ROWS, h - y); all.push(give({ kind, data: slice(y, n), w, h: n, srgb, level })) }
  const done = await Promise.all(all); return { data: Buffer.concat(done.map((d) => Buffer.from(d.data.buffer, d.data.byteOffset, d.data.byteLength))), head: done[0].head }
}

export const hdr = (rgb, w, h, level = 2) => whole('hdr', w, h, (y, n) => {
  const px = new Uint16Array(w * n * 4)
  for (let i = y * w * 3, j = 0; j < px.length; i += 3, j += 4) { px[j] = half(Math.min(65000, Math.max(0, rgb[i]))); px[j + 1] = half(Math.min(65000, Math.max(0, rgb[i + 1]))); px[j + 2] = half(Math.min(65000, Math.max(0, rgb[i + 2]))); px[j + 3] = 15360 }
  return px
}, false, level)

export const ldr = (rgba, w, h, srgb, level = 2) => whole('ldr', w, h, (y, n) => rgba.slice(y * w * 4, (y + n) * w * 4), srgb, level)

export const join = (levels, w, h, faces = 1) => {
  const c = createDefaultContainer(), f = levels[0][0].head
  c.vkFormat = f.vkFormat; c.typeSize = f.typeSize; c.pixelWidth = w; c.pixelHeight = h; c.pixelDepth = 0; c.layerCount = 0; c.faceCount = faces; c.levelCount = levels.length
  c.dataFormatDescriptor = f.dataFormatDescriptor; c.supercompressionScheme = 2; c.globalData = null; c.keyValue = { KTXwriter: 'museum of metal' }
  c.levels = levels.map((l) => { const d = Buffer.concat(l.map((x) => Buffer.from(x.data))); return { levelData: new Uint8Array(zlib.zstdCompressSync(d, { params: { [zlib.constants.ZSTD_c_compressionLevel]: 17 } })), uncompressedByteLength: d.length } })
  return write(c, { keepWriter: true })
}

export const back = async (file, level = 0, face = 0) => {
  const B = await basis(), k = new B.KTX2File(new Uint8Array(file))
  try {
    if (!k.isValid()) throw new Error('the packed file cannot be read')
    k.startTranscoding()
    const info = k.getImageLevelInfo(level, 0, face), hdr = k.isHDR(), f = hdr ? B.transcoder_texture_format.cTFRGBA_HALF.value : B.transcoder_texture_format.cTFRGBA32.value
    const out = new Uint8Array(k.getImageTranscodedSizeInBytes(level, 0, face, f))
    if (!k.transcodeImage(out, level, 0, face, f, 0, -1, -1)) throw new Error('the packed file cannot be read back')
    return { w: info.origWidth, h: info.origHeight, data: hdr ? new Uint16Array(out.buffer) : out, hdr }
  } finally { k.close(); k.delete() }
}

/** A picture of whole numbers from 0 to 255 with any number of layers, layers last. */
export const bytes = (at) => {
  const b = fs.readFileSync(at), two = b.readUInt8(6) > 1, n = two ? b.readUInt32LE(8) : b.readUInt16LE(8), s = two ? 12 : 10, head = b.toString('latin1', s, s + n), [h, w, c] = head.match(/shape['"]:\s*\(([^)]*)\)/)[1].split(',').map((x) => parseInt(x)), data = b.subarray(s + n)
  if (!/['"]\|u1['"]/.test(head) || /True/.test(head.match(/fortran_order['"]:\s*(\w+)/)[1]) || data.length !== h * w * c) throw new Error(`${path.basename(at)}: ${head.trim()}, ${data.length} bytes`)
  return { w, h, c, data }
}
export const npy = (at, channels = 3) => {
  const b = fs.readFileSync(at), two = b.readUInt8(6) > 1, n = two ? b.readUInt32LE(8) : b.readUInt16LE(8), s = two ? 12 : 10, head = b.toString('latin1', s, s + n)
  const shape = head.match(/shape['"]:\s*\(([^)]*)\)/)[1].split(',').map((x) => parseInt(x)).filter(Number.isFinite), type = head.match(/descr['"]:\s*['"]([^'"]+)/)[1], picture = shape.length === 3
  if (/True/.test(head.match(/fortran_order['"]:\s*(\w+)/)[1]) || shape.length < 2 || shape.length > 3 || shape.at(-1) < channels || !['<f2', '<f4'].includes(type)) throw new Error(`${path.basename(at)}: ${type} ${shape}`)
  const [h, w] = picture ? shape : [shape[0], 1], c = shape.at(-1), out = new Float32Array(w * h * channels), raw = b.subarray(s + n), need = w * h * c * (type === '<f2' ? 2 : 4); if (raw.length !== need) throw new Error(`${path.basename(at)}: ${raw.length} bytes of pictures instead of ${need}, the file is cut off or too long`); const src = type === '<f2' ? new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + w * h * c * 2)) : new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + w * h * c * 4))
  for (let i = 0, j = 0; j < out.length; i += c, j += channels) for (let k = 0; k < channels; k++) { const x = type === '<f2' ? full(src[i + k]) : src[i + k]; out[j + k] = Number.isFinite(x) && (x > 0 || !picture) ? x : 0 }
  return { w: picture ? w : channels, h, data: out }
}

export const put = (folder, name, ext, data, keep) => {
  const file = `${name}.${sha(data).slice(0, 8)}.${ext}`; fs.mkdirSync(folder, { recursive: true })
  for (const f of fs.readdirSync(folder)) if (f !== file && f.startsWith(`${name}.`) && f.endsWith(`.${ext}`) && f.length === file.length && !keep?.has(f)) fs.rmSync(path.join(folder, f))
  const to = path.join(folder, file); if (!fs.existsSync(to) || fs.statSync(to).size !== data.length) { fs.writeFileSync(`${to}.new`, data); fs.renameSync(`${to}.new`, to) } return file
}

export const index = (at, change) => {
  const file = path.join(at, 'index.json'), lock = `${file}.lock`
  for (let i = 0; ; i++) { try { fs.mkdirSync(lock); break } catch { if (i > 100) throw new Error('index.json stays locked'); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100) } }
  try { const v = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { rooms: {}, skins: {} }; change(v); for (const k of ['rooms', 'skins']) v[k] = Object.fromEntries(Object.entries(v[k]).sort(([a], [b]) => (a < b ? -1 : 1))); fs.writeFileSync(`${file}.new`, `${JSON.stringify(v, null, 1)}\n`); fs.renameSync(`${file}.new`, file); return v } finally { fs.rmdirSync(lock) }
}

export const fullBlocks = (file) => { const b = Buffer.from(file), at = Number(b.readBigUInt64LE(80)), n = Number(b.readBigUInt64LE(88)); return b.readUInt32LE(44) === 2 ? zlib.zstdDecompressSync(b.subarray(at, at + n)) : b.subarray(at, at + n) }
