import type { Tier } from '../engine/state'

const SOFT = /swiftshader|llvmpipe|softpipe|basic render/
const VEILED = /or similar/
const CARD = /nvidia|geforce|quadro|\brtx\b|radeon(?: ?\(tm\))? (?:rx|pro)\b|apple m\d|arc(?: ?\(tm\))? [ab]\d{3}(?!v)/, OLD = /(gt |gtx? ?[4-9]\d\d\b|mx ?\d)/
const INSIDE = /radeon(?: ?\(tm\))? (?:graphics|vega|r[2-9]\b|\d{3}m\b)|vega \d+ graphics|\bintel\b|\biris\b|\buhd\b|\barc\b|adreno|mali|immortalis|xclipse|powervr|videocore|tegra/
const WEAK_PHONE = /mali-(?:g[1-6]\d\b|[t4])|adreno(?: ?\(tm\))? [1-6]|powervr/, PHONE = /apple gpu|adreno|mali|immortalis|xclipse/

/** Whether pictures are reckoned by the processor itself, for want of a graphics chip. */
export const bySoftware = (name: string) => SOFT.test(name.toLowerCase())
export function byName(name: string, { phone = false, mem = 8, big = 16384 } = {}): Tier | null {
  const n = name.toLowerCase()
  if (SOFT.test(n) || big < 8192) return 'low'
  if (phone) return mem <= 4 || WEAK_PHONE.test(n) ? 'low' : PHONE.test(n) ? 'medium' : null
  if (VEILED.test(n) && !/nvidia|geforce/.test(n)) return /intel/.test(n) ? 'low' : null
  if (CARD.test(n)) return OLD.test(n) ? 'medium' : 'high'
  return INSIDE.test(n) ? 'low' : null
}
