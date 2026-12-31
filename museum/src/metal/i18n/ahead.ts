import { LANGUAGES, type AltLang } from './languages'

/** The families of a language's letters as fonts.css names them: for headings, and for reading. */
const HINDI = ['Stone Deva Cut', 'Stone Deva'], BANGLA = ['Stone Beng Cut', 'Stone Beng'], URDU = ['Stone Nastaliq', 'Stone Naskh']
export const LETTERS: Record<AltLang, readonly string[]> = {
  hi: HINDI, ne: HINDI, doi: HINDI, kok: HINDI, mai: HINDI, brx: HINDI, mr: ['Stone Deva Mr Cut', 'Stone Deva'], sa: ['Stone Deva Sa Cut', 'Stone Deva'], bn: BANGLA, as: BANGLA,
  gu: ['Stone Gujr Cut', 'Stone Gujr'], pa: ['Stone Guru Cut', 'Stone Guru'], kn: ['Stone Knda Cut', 'Stone Knda'], ml: ['Stone Mlym Cut', 'Stone Mlym'], or: ['Stone Orya Cut', 'Stone Orya'], ta: ['Stone Taml Cut', 'Stone Taml'], te: ['Stone Telu Cut', 'Stone Telu'],
  mni: ['Stone Mtei'], sat: ['Stone Olck'], ur: URDU, ks: URDU, sd: ['Stone Sindhi Cut', 'Stone Naskh'],
}
/** What the head of the museum's page runs before anything else of it: the language of the link, or the one chosen last time, and its letters are asked for at once, ahead of models and pictures. The page itself is one for all languages and cannot know. */
export const AHEAD = `(function(){try{var a=${JSON.stringify(Object.fromEntries(LANGUAGES.filter((l) => l.id !== 'en').map((l) => [l.id, [l.native, ...LETTERS[l.id as AltLang]]])))},l=new URLSearchParams(location.search).get('lang');if(l!=='en'&&!a[l])l=JSON.parse(localStorage.getItem('metal.prefs')||'{}').lang;var q=a[l];if(q)for(var i=1;i<q.length;i++)for(var w=400;w<=500;w+=100)document.fonts.load(w+' 16px "'+q[i]+'"',q[0]).catch(function(){})}catch(e){}})()`
/** After so long the page shows itself in whatever letters the machine has, ms from the first wait for that language. */
export const LATEST = 3000
const since = new Map<string, number>()
/** How long is still waited for the letters of a language. */
export const waitsFor = (lang: string, now: number, first = since) => { if (!first.has(lang)) first.set(lang, now); return Math.max(0, first.get(lang)! + LATEST - now) }
