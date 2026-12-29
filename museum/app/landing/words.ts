/**
 * The words of the home page that the dictionaries (src/metal/i18n) do not have already. English stands here, every other language in home/<language>.json.
 * Every language but English is a machine-made draft, to be read by a native speaker.
 */
import type { Lang } from '../../src/metal/i18n/core'
import { over } from '../../src/metal/i18n/over'

export type FeatureId = 'bell' | 'sound' | 'india' | 'gong' | 'echo' | 'terrace' | 'film' | 'guide' | 'aloft' | 'map' | 'headset' | 'piece' | 'closer' | 'coins' | 'games' | 'pour' | 'raise' | 'chase' | 'bowl' | 'inlay' | 'wire' | 'coin' | 'trail' | 'passport' | 'night' | 'views' | 'photo'
type Two = [title: string, body: string]
export interface PageWords {
  nav: { about: string; spaces: string; experience: string; visit: string; access: string; bazaar: string }
  enter: string; watch: string; tour: string; textGuide: string; skip: string; menuOpen: string; menuClose: string; sections: string; language: string; top: string; scroll: string
  facts: { scanned: string; /** until a language has it, its line ends without */ nature?: string; languages: string; count: string; admission: string; free: string }
  about: { title: string; body: string; places: string; view: string; none: string }
  spaces: { eyebrow: string; title: string; groups: [string, string, string]; works: string }
  rooms: { outside: string; lip: string; round: string }
  exp: { eyebrow: string; title: string; lede: string; groups: [string, string, string, string]; startFilm: string; takeTour: string }
  /** A title of its own only where the dictionaries have none. */
  features: { india: string; gong: string; echo: Two; terrace: Two; film: Two; guide: Two; aloft: Two; headset: Two; piece: Two; closer: Two; coins: Two; trail: Two; passport: string; views: string; photo: Two }
  visit: { eyebrow: string; title: string; best: string; alt: string; steps: [Two, Two, Two, Two] }
  access: { eyebrow: string; title: string; body: string; alt: string; list: string[]; read: string }
  close: { partners: string; dc: string; iit: string; kicker: string; title: string; shop: string }
  foot: { visit: string; museum: string; film: string; about: string; credits: string; privacy: string; curators: string }
}

const en: PageWords = {
  nav: { about: 'The bell', spaces: 'Rooms', experience: 'Experience', visit: 'Visit', access: 'Access', bazaar: 'Bazaar' },
  enter: 'Enter the bell', watch: 'Watch the film', tour: 'Take the guided tour', textGuide: 'Accessible text guide', skip: 'Skip to content', menuOpen: 'Open menu', menuClose: 'Close menu', sections: 'Sections', language: 'Language', top: 'Back to top', scroll: 'Scroll',
  facts: { scanned: '{n}, nearly all scanned from the real object', nature: 'and {n} pieces of ore and native metal', languages: 'Languages', count: 'English and {n} languages of India', admission: 'Admission', free: 'Free, in the browser' },
  about: {
    title: 'A bell you can walk into.',
    body: 'The works come from museums and collections in India and in many other countries, nearly all as scans that they share openly. Each keeps its own date, place and credit.',
    places: 'places to walk into', view: 'works on view', none: 'downloads or sign-up needed',
  },
  spaces: { eyebrow: 'Explore the rooms', title: 'One bell, {n} places', groups: ['Into the bell', 'What metal is for', 'Up to the crown'], works: '{n} works.' },
  rooms: {
    outside: 'High above the clouds you cross a bridge between two chains, and the great bell grows until it covers the sky.',
    lip: 'A terrace round the outside of the great bell, with works under the open sky.',
    round: 'A round hall in the middle of the museum. From here a way leads to each of the eight bells.',
  },
  exp: { eyebrow: 'The experience', title: 'Not only for looking', lede: 'Every picture on this page was taken inside the museum.', groups: ['Places to look for', 'Ways to go round', 'The works and the craft', 'Light and pictures'], startFilm: 'Start the film', takeTour: 'Take the tour' },
  features: {
    india: 'The gate is a pair of great cymbals. The left one carries a map of India in relief.',
    gong: 'Step on the great disc in the middle of the Round. One long note, and it carries you up through seven storeys, past golden niches, to the lamps.',
    echo: ['Hear your own voice in the gong', 'Say something, and the great bell gives it back. Your voice stays on your device.'],
    terrace: ['Walk above the clouds', 'The terrace goes all the way round the great bell. Eight small bells hang from one bent arm, and beyond the rail there are only clouds and the evening sky.'],
    film: ['A film through the great bell', 'Sit back for seven minutes and be carried over the clouds, past the fire and up through the rings to the crown, with captions that can be read aloud. Pause it, move along it, or step out and walk.'],
    guide: ['Be shown round', 'Take the guided tour and you are walked from room to room, told what to look at, and waited for. Pause it, skip a stop, or wander off and be led back.'],
    aloft: ['Rise above it', 'Be lifted over the great bell or over its eight bells, turn it under you, and be set down where you stood.'],
    headset: ['Walk it in a headset', 'Where the browser offers it, the bell opens at true scale: point to walk, pull the trigger to read about a work. This part has not yet been tried on a real headset.'],
    piece: ['Every work in your hands', 'Open a work, turn it, come close enough to see the marks of the tools, and read what is known of it.'],
    closer: ['A closer look', 'Bring the surface of any work up to sixteen times nearer, with a lamp to bring out the relief and a measure in centimetres where its true size is known.'],
    coins: ['Old coins on the trader’s counters', 'Bend over the trays in the Market: silver with punched signs from the time of the Mauryas, coins of Indo-Greek and Kushan kings, rupees of the Mughals.'],
    trail: ['Find the animals', 'A trail for families: eight animals hidden among the works, each with a clue. Find them all and keep the page as a picture.'],
    passport: 'Everything you finish leaves a seal in your passport. Save the page as a picture.',
    views: 'Photo mode takes you to good places to stand, from the first link of the chain to the dancer in the crown.',
    photo: ['Photographs worth keeping', 'Hold still and the light is traced again from exactly where you stand, bounce by bounce.'],
  },
  visit: {
    eyebrow: 'Plan your visit', title: 'Come in your own way', best: 'Best on a laptop or desktop, with headphones. The picture adapts to the device.', alt: 'The Round',
    steps: [
      ['Open it', 'It runs in any modern browser, on a laptop, tablet or phone. Nothing to install.'],
      ['Look and walk', 'Drag to look round, and click the floor to walk there. W A S D or the arrow keys walk, Shift runs, Space jumps. On a phone, use the ring and drag.'],
      ['Find your way', 'The plan in the corner shows where you are. Choose a room on it and you are taken there. M hides or shows it, and H shows every control.'],
      ['Bring your time', 'Stay for ten minutes or an evening. Your passport remembers on this device what you have finished.'],
    ],
  },
  access: { eyebrow: 'Accessibility & languages', title: 'Open to everyone', body: 'The captions of the museum and every control change language at any time, from the entry screen or the toolbar. The museum speaks all 22 scheduled languages of India and English. The labels of the works are complete in English and 19 of them; in Bodo, Manipuri and Santali most labels are still in English.', alt: 'In the Copper Bell, with the list of languages open', list: ['The whole museum as a page that can be read, searched and printed', 'Every room and work reachable from the keyboard', 'Captions, a voice to read them, and the sounds of the rooms in words', 'A still version for anyone whom motion makes ill'], read: 'Read the museum as a page' },
  close: { partners: 'Presented by', dc: 'DC Handicrafts: Indian Handicrafts, continuing tradition', iit: 'IIT Kharagpur', kicker: 'The bell is open', title: 'Step inside', shop: 'Visit the Bazaar' },
  foot: { visit: 'Visit', museum: 'The museum', film: 'The film', about: 'About', credits: 'Credits and licences', privacy: 'What we keep', curators: 'Curators' },
}
export const ENGLISH_PAGE = en
/** Every English text by its path, such as `about.title` or `visit.steps.0.1`. */
const flat = (o: object, at = ''): [string, string][] => Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [[at + k, v] as [string, string]] : flat(v as object, `${at}${k}.`)))
export const SAID: readonly (readonly [string, string])[] = flat(en)
/** The words with those of the curators laid over them, by the same paths; the very same when there are none. */
export function relaid(w: PageWords, own: Readonly<Record<string, string>>): PageWords {
  if (!Object.keys(own).length) return w
  const out = structuredClone(w) as unknown as Record<string, unknown>
  for (const [k] of SAID) {
    if (!own[k]) continue
    const way = k.split('.'), last = way.pop()!, at = way.reduce<Record<string, unknown> | undefined>((o, s) => o?.[s] as Record<string, unknown> | undefined, out)
    if (at) at[last] = own[k]
  }
  return out as unknown as PageWords
}
export async function pageWords(lang: Lang): Promise<PageWords> {
  return lang === 'en' ? en : over<PageWords>(en, ((await import(`./home/${lang}.json`)) as { default: Partial<PageWords> }).default)
}
