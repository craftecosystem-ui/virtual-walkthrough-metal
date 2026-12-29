/** What the home page shows and in what order: its rooms and its features, group by group. Which rooms are open, ./rooms.ts says. Pictures: public/brand/landing, taken by scripts/look/home.mjs. Sutradhar reads this file without the engine. */
import type { Key } from '../../src/metal/i18n/en'
import type { FeatureId, PageWords } from './words'

/** A card for each packed room (public/rooms/index.json). `name`: where the packed room holds several of the plan's rooms, its name for all of them. `line`: a text of the dictionaries; those without one have it in words.ts. */
export interface RoomCard { room: string; name?: Key; line?: Key; /** its name in Sutradhar's lists */ called: string }
/** Rooms, in the order one meets them. */
export const ROOM_GROUPS: readonly (readonly RoomCard[])[] = [
  [{ room: 'outside', called: 'The Chain' }, { room: 'lip', name: 'floor.lip', called: 'The Lip' }, { room: 'round', called: 'The Round' }, { room: 'fire', line: 'card.fire', called: 'The Fire' }, { room: 'hold', line: 'card.hold', called: 'The Hold' }],
  [
    { room: 'copper', line: 'card.copper', called: 'The Copper Bell' }, { room: 'bronze', line: 'card.bronze', called: 'The Bronze Bell' }, { room: 'brass', line: 'card.brass', called: 'The Brass Bell' }, { room: 'thread', line: 'card.thread', called: 'The Thread Bell' },
    { room: 'iron', line: 'card.iron', called: 'The Iron Bell' }, { room: 'bidri', line: 'card.bidri', called: 'The Bidri Bell' }, { room: 'silver', line: 'card.silver', called: 'The Silver Bell' }, { room: 'gold', line: 'card.gold', called: 'The Gold Bell' },
  ],
  [
    { room: 'house', line: 'card.house', called: 'The House' }, { room: 'market', line: 'card.market', name: 'floor.market', called: 'Market' }, { room: 'field', line: 'card.field', name: 'floor.field', called: 'Field' }, { room: 'voice', line: 'card.voice', name: 'floor.voice', called: 'Voice' },
    { room: 'body', line: 'card.body', name: 'card.name.body', called: 'The Body' }, { room: 'sky', line: 'card.sky', name: 'floor.sky', called: 'Sky' },
  ],
  [{ room: 'lamp', line: 'card.lamp', name: 'card.name.lamp', called: 'The Lamp' }, { room: 'crown', line: 'card.crown', name: 'floor.crown', called: 'The Dancer' }],
]
export interface Card { id: FeatureId; image: string; /** title and text, where the dictionaries have them already; else words.ts has them */ title?: Key; text?: Key; /** a game: its station gives both, in every language; `called` is its name in Sutradhar's lists */ game?: { id: string; called: string }; /** the packed rooms it needs: while one of them is closed there is no card */ rooms?: readonly string[]; /** only with the hours of the day (sky/sun.ts) */ hours?: true; link?: { href: string; say: keyof Pick<PageWords['exp'], 'startFilm' | 'takeTour'> } }
export const FEATURE_GROUPS: readonly (readonly Card[])[] = [
  [
    { id: 'bell', image: 'f-bell', title: 'do.bell', text: 'do.bell.line', rooms: ['outside'] }, { id: 'sound', image: 'f-sound', title: 'do.sound', text: 'do.sound.line' },
    { id: 'india', image: 'f-india', title: 'panel.india', rooms: ['outside'] }, { id: 'gong', image: 'f-gong', title: 'gong.title', rooms: ['round', 'lamp'] }, { id: 'echo', image: 'f-echo', rooms: ['round', 'lamp'] }, { id: 'terrace', image: 'f-lip', rooms: ['lip'] },
  ],
  [
    { id: 'film', image: 'f-film', link: { href: '/gallery?autostart&tour', say: 'startFilm' } }, { id: 'guide', image: 'f-guide', link: { href: '/gallery?autostart&guided', say: 'takeTour' } },
    { id: 'map', image: 'f-map', title: 'do.map', text: 'do.map.line' }, { id: 'aloft', image: 'f-aloft', rooms: ['outside'] }, { id: 'headset', image: 'f-headset' },
  ],
  [
    { id: 'piece', image: 'f-piece' }, { id: 'closer', image: 'f-closer' }, { id: 'coins', image: 'f-coins', rooms: ['market'] }, { id: 'games', image: 'f-games', title: 'do.games', text: 'do.games.line', rooms: ['fire'] },
    { id: 'pour', image: 'f-pour', game: { id: 'game-pour', called: 'Pour' }, rooms: ['fire'] }, { id: 'raise', image: 'f-raise', game: { id: 'game-raise', called: 'Raise' }, rooms: ['fire'] },
    { id: 'chase', image: 'f-chase', game: { id: 'game-chase', called: 'Chase' }, rooms: ['fire'] }, { id: 'bowl', image: 'f-thread', game: { id: 'game-thread', called: 'Lay the thread' }, rooms: ['fire'] }, { id: 'inlay', image: 'f-inlay', game: { id: 'game-inlay', called: 'Let in the silver' }, rooms: ['fire'] }, { id: 'wire', image: 'f-wire', game: { id: 'game-wire', called: 'Draw the wire' }, rooms: ['fire'] }, { id: 'coin', image: 'f-coin', game: { id: 'game-coin', called: 'Strike the coin' }, rooms: ['fire'] },
    { id: 'trail', image: 'f-trail', rooms: ['copper', 'brass', 'iron', 'thread', 'house', 'lamp', 'lip'] }, { id: 'passport', image: 'f-passport', title: 'pass.title' },
  ],
  [{ id: 'night', image: 'f-night', title: 'do.night', text: 'do.night.line', hours: true }, { id: 'views', image: 'f-views', title: 'frame.title' }, { id: 'photo', image: 'f-photo' }],
]
/** How many of a row's cards are broader, so that every row is full: rooms stand four to a row and a broad one takes two places; features three to a row, and two broad ones fill one. The first are the broad ones. */
export const broadRooms = (n: number) => Math.min(n, (4 - (n % 4)) % 4)
export const broadFeatures = (n: number) => Math.min(n, [0, 4, 2][n % 3]!)
