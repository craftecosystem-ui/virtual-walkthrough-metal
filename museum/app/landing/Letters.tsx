'use client'

import { preload } from 'react-dom'
import type { Lang } from '../../src/metal/i18n/core'

/** The files of letters that the first screen is written with. Fetched with the page and not after its style sheet, so that no line is set twice and nothing moves. */
const hindi = [
    new URL('../../src/metal/i18n/fonts/tiro-devanagari-hindi-400.woff2', import.meta.url).href,
    new URL('../../src/metal/i18n/fonts/mukta-devanagari-400.woff2', import.meta.url).href,
    new URL('../../src/metal/i18n/fonts/mukta-devanagari-500.woff2', import.meta.url).href,
  ],
  marathi = [
    new URL('../../src/metal/i18n/fonts/tiro-devanagari-marathi-400.woff2', import.meta.url).href,
    new URL('../../src/metal/i18n/fonts/mukta-devanagari-400.woff2', import.meta.url).href,
    new URL('../../src/metal/i18n/fonts/mukta-devanagari-500.woff2', import.meta.url).href,
  ],
  sanskrit = [
    new URL('../../src/metal/i18n/fonts/tiro-devanagari-sanskrit-400.woff2', import.meta.url).href,
    new URL('../../src/metal/i18n/fonts/mukta-devanagari-400.woff2', import.meta.url).href,
    new URL('../../src/metal/i18n/fonts/mukta-devanagari-500.woff2', import.meta.url).href,
  ],
  bangla = [
    new URL('../../src/metal/i18n/fonts/tiro-bangla-400.woff2', import.meta.url).href,
    new URL('../../src/metal/i18n/fonts/hind-siliguri-bengali-400.woff2', import.meta.url).href,
    new URL('../../src/metal/i18n/fonts/hind-siliguri-bengali-500.woff2', import.meta.url).href,
  ],
  gujarati = [
    new URL('../../src/metal/i18n/fonts/noto-serif-gujarati-400.woff2', import.meta.url).href,
    new URL('../../src/metal/i18n/fonts/anek-gujarati.woff2', import.meta.url).href,
  ],
  gurmukhi = [
    new URL('../../src/metal/i18n/fonts/tiro-gurmukhi-400.woff2', import.meta.url).href,
    new URL('../../src/metal/i18n/fonts/mukta-mahee-400.woff2', import.meta.url).href,
    new URL('../../src/metal/i18n/fonts/mukta-mahee-500.woff2', import.meta.url).href,
  ],
  kannada = [
    new URL('../../src/metal/i18n/fonts/tiro-kannada-400.woff2', import.meta.url).href,
    new URL('../../src/metal/i18n/fonts/anek-kannada.woff2', import.meta.url).href,
  ],
  malayalam = [
    new URL('../../src/metal/i18n/fonts/noto-serif-malayalam-400.woff2', import.meta.url).href,
    new URL('../../src/metal/i18n/fonts/anek-malayalam.woff2', import.meta.url).href,
  ],
  odia = [
    new URL('../../src/metal/i18n/fonts/noto-serif-oriya-400.woff2', import.meta.url).href,
    new URL('../../src/metal/i18n/fonts/anek-odia.woff2', import.meta.url).href,
  ],
  tamil = [
    new URL('../../src/metal/i18n/fonts/tiro-tamil-400.woff2', import.meta.url).href,
    new URL('../../src/metal/i18n/fonts/mukta-malar-400.woff2', import.meta.url).href,
    new URL('../../src/metal/i18n/fonts/mukta-malar-500.woff2', import.meta.url).href,
  ],
  telugu = [
    new URL('../../src/metal/i18n/fonts/tiro-telugu-400.woff2', import.meta.url).href,
    new URL('../../src/metal/i18n/fonts/anek-telugu.woff2', import.meta.url).href,
  ],
  meetei = [
    new URL('../../src/metal/i18n/fonts/noto-sans-meetei-mayek.woff2', import.meta.url).href,
  ],
  olChiki = [
    new URL('../../src/metal/i18n/fonts/noto-sans-ol-chiki.woff2', import.meta.url).href,
  ],
  nastaliq = [
    new URL('../../src/metal/i18n/fonts/noto-nastaliq-urdu-400.woff2', import.meta.url).href,
    new URL('../../src/metal/i18n/fonts/noto-naskh-arabic.woff2', import.meta.url).href,
  ],
  sindhi = [
    new URL('../../src/metal/i18n/fonts/sindhi-heads-400.woff2', import.meta.url).href,
    new URL('../../src/metal/i18n/fonts/noto-naskh-arabic.woff2', import.meta.url).href,
  ]
const FILES: Record<Lang, string[]> = {
  en: [
    new URL('../../node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-400-normal.woff2', import.meta.url).href,
    new URL('../../node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-400-italic.woff2', import.meta.url).href,
    new URL('../../node_modules/@fontsource/inter/files/inter-latin-400-normal.woff2', import.meta.url).href,
    new URL('../../node_modules/@fontsource/inter/files/inter-latin-500-normal.woff2', import.meta.url).href,
  ],
  hi: hindi, ne: hindi, doi: hindi, kok: hindi, mai: hindi, brx: hindi, mr: marathi, sa: sanskrit, bn: bangla, as: bangla, gu: gujarati, pa: gurmukhi, kn: kannada, ml: malayalam, or: odia, ta: tamil, te: telugu, mni: meetei, sat: olChiki, ur: nastaliq, ks: nastaliq, sd: sindhi,
}

export function Letters({ lang }: { lang: Lang }) {
  for (const href of FILES[lang]) preload(href, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' })
  return null
}
