import type { Key } from '../i18n/en'
import { HOURS_OPEN } from '../sky/sun'
import type { ZoneId } from '../world/base'

const DOI = 'https://doi.org/10.57756/', BEATE = 'Beate Pomberger'
export type HeardAs = { word: Key } | { room: ZoneId }
export interface SoundCredit { title: string; by: string; year?: number; /** where it is kept, if not in the museum in Vienna */ from?: string; /** CC BY 4.0 if nothing is said */ free?: true; url: string; parts: { of: string; as: HeardAs[] }[] }
const word = (...k: Key[]): HeardAs[] => k.map((q) => ({ word: q })), room = (...z: ZoneId[]): HeardAs[] => z.map((q) => ({ room: q }))

export const SOUND_CREDITS: SoundCredit[] = [
  { title: 'Sound recordings of Roman bells of Ovilava (Ancient Wels, AT)', by: BEATE, year: 2024, url: DOI + 'rrcu8n', parts: [
    { of: 'Bell 298', as: room('copper') }, { of: 'Bell 226.136', as: room('bronze') }, { of: 'Bell 322', as: room('brass') }, { of: 'Bell 240', as: room('silver') }, { of: 'Bell 247', as: room('gold') }, { of: 'These five together with the next three', as: word('heard.hum') }] },
  { title: 'Sound recordings of original Avar pellet bells and Roman bells, sites Bratislava-Devínska Nová Ves, Bratislava-Záhorská Bystica, Bratislava-Rusovce, Vištuk, Komárno, Streda nad Bodrogom, Bratislava-Židovská ulica', by: BEATE, year: 2024, url: DOI + '8nbz78', parts: [
    { of: 'Bell from Vištuk, AP 76204', as: room('thread') }, { of: 'Bell from Komárno, AP 13771', as: room('iron') }, { of: 'Bell from Židovská ulica, HF 23165', as: word('sound.one') }, { of: 'Bell from Rusovce, AP 9445', as: word('heard.small') }] },
  { title: 'Sound recordings of Roman bells and Avar pellet bells from Vindobona and Vienna', by: BEATE, year: 2024, url: DOI + 'ra3vc9', parts: [
    { of: 'Bell from Triester Straße, MV 9.950/4', as: room('bidri') }, { of: 'Pellet bells from Csokorgasse, grave 660, and Liesing, grave 8', as: word('heard.small') }] },
  { title: 'Klingender Trachtschmuck aus dem eisenzeitlichen Gräberfeld Hallstatt. Soundtracks of 18 sounding jewellery of Hallstatt and 3 sounding jewellery of Serbia', by: `${BEATE}, Jörg Mühlhans`, year: 2024, url: DOI + 'r2xhb3', parts: [
    { of: 'Bell with clapper, grave 765', as: word('heard.great', 'heard.stroke', 'heard.rise') }, { of: 'Brooch with eighteen pairs of small cymbals, grave 505, and pendant with rings, grave 449', as: word('heard.cymbals') }, { of: 'Pendants with rattling rings, graves 46, 106 and 611', as: word('heard.links') }] },
  { title: 'Sound recordings of original pellet bells from Komárno, SK, cemeteries Komárno IX (Lodenica cemetery)', by: BEATE, year: 2024, url: DOI + '3v92sa', parts: [{ of: 'Pellet bell from grave 107', as: word('heard.small') }] },
  { title: 'Sound recordings of original Avar pellet bells from the Rippl-Rónai Museum Kaposvár', by: BEATE, year: 2025, url: DOI + 'hkqxxz', parts: [{ of: 'Pellet bells from Kaposvár 33, graves 18 and 43', as: word('heard.small') }] },
  { title: 'Sound recordings of Roman bells and Early Middle Age pellet bells and bells kept in the Savaria Museum Szombathely', by: BEATE, year: 2024, url: DOI + 'jgyabs', parts: [{ of: 'Bells RK 5438013 and RK 543806', as: word('heard.small') }] },
  { title: 'Tao-Chi Gong', by: 'the_very_Real_Horst', from: 'Freesound', free: true, url: 'https://freesound.org/people/the_very_Real_Horst/sounds/240382/', parts: [{ of: 'The last stroke, on a large Chinese gong', as: word('gong.title') }] },
  { title: 'Dungchen Festival Horns - Bhutan', by: 'RTB45', from: 'Freesound', url: 'https://freesound.org/people/RTB45/sounds/192680/', parts: [{ of: 'Two notes of the great horns, blown by Buddhist monks at a festival in the Tung valley, Bumthang, Bhutan', as: room('blown') }] },
  { title: 'Couvercle en aluminium 20 cm', by: 'Joseph Sardin', from: 'BigSoundBank', free: true, url: 'https://bigsoundbank.com/couvercle-en-aluminium-20cm-sample-s0379.html', parts: [{ of: 'A lid of aluminium, struck with a wooden stick', as: word('heard.kitchen') }] },
  { title: 'Casserole 5', by: 'Joseph Sardin', from: 'BigSoundBank', free: true, url: 'https://bigsoundbank.com/casserole-5-s2960.html', parts: [{ of: 'Six strokes on a saucepan', as: word('heard.kitchen') }] },
  { title: 'Coins 1', by: 'Joseph Sardin', from: 'BigSoundBank', free: true, url: 'https://bigsoundbank.com/coins-1-s0193.html', parts: [{ of: 'Eight coins', as: word('heard.coins') }] },
  { title: 'Small Brass Bells For Indian Dancers', by: 'Calcuttan', from: 'Freesound', free: true, url: 'https://freesound.org/people/Calcuttan/sounds/257914/', parts: [{ of: 'Four passages', as: word('heard.anklets') }] },
  { title: 'Grandfather clock: ticking', by: 'Joseph Sardin', from: 'BigSoundBank', free: true, url: 'https://bigsoundbank.com/grandfather-clock-ticking-s1567.html', parts: [{ of: 'Two passages', as: word('heard.clockwork') }] },
  { title: 'Pendulum mechanism 3', by: 'Joseph Sardin', from: 'BigSoundBank', free: true, url: 'https://bigsoundbank.com/pendulum-mechanism-3-s3359.html', parts: [{ of: 'The whole recording', as: word('heard.clockwork') }] },
  { title: 'Sunday Busy Indian Market Sound', by: 'Jibanshil', from: 'Freesound', url: 'https://freesound.org/people/Jibanshil/sounds/861934/', parts: [{ of: 'Three passages', as: word('heard.market') }] },
  ...[1, 2, 3, 4].map((n): SoundCredit => ({ title: `Large Anvil & Steel Hammer ${n}`, by: 'Benboncan', from: 'Freesound', url: `https://freesound.org/people/Benboncan/sounds/${103628 + n}/`, parts: [{ of: 'One stroke', as: word('heard.hammer') }] })),
]
export const MADE_HERE: Key[] = ['heard.wind', 'sound.flames', 'sound.steps', 'heard.gate', ...(HOURS_OPEN ? (['heard.crickets'] as Key[]) : [])]
