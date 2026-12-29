/**
 * What this museum lets its curators set in Sutradhar beyond its records (docs/MUSEUM-SIDE.md there): each line is a value
 * of its own in `sd_values`, with the key `<group>.<field>`, which is also its id in Sutradhar's ledger. This list is the only
 * one: the server sends what is in it, the page takes what is in it, and Sutradhar's screens are made from it.
 *
 *   setting('walking', 'eyes')                       the curators' value where the visitor is now, or `built`
 *   setting('rooms', 'lamps', { room: 'copper' })      the same for another place
 *
 * `built` is always what the museum does without Sutradhar, so with nothing set nothing is different; what costs anything at
 * all asks `touched()` first. What a visitor has chosen on this device goes before all of it. Every line can be set for the
 * museum and for one exhibition; what else it can be set for is in REACH, and only what the code that reads it really asks for
 * may stand there. No module may read a setting while it loads: the values come with the page (ui/StoneClient.tsx) and, with a
 * curator's drafts in them, with the content (tests/unit/sutradhar-settings.test.ts).
 */
import * as goods from '../market/types'
import { LANGUAGES } from '../i18n/languages'
import { NAMES } from '../world/base'
import { nearest, readScope, type At, type Row } from './reach'

interface Words { label: string; help?: string; says?: string }
export type Field<T> = Words & { built: T } & (
  | { kind: 'number'; min: number; max: number; step: number; unit?: string }
  | { kind: 'switch' }
  | { kind: 'choice'; options: readonly (readonly [string, string])[] }
  | { kind: 'text'; most: number; long?: boolean }
  | { kind: 'picture' }
  | { kind: 'sound' }
  | { kind: 'colour' }
  /** A day, like 2027-01-31. */
  | { kind: 'date' }
  /** An address on the web, or of a page of this museum. */
  | { kind: 'link' }
  /** [x, y, z] in metres. */
  | { kind: 'point' }
  /** [x, y], each from 0 to 1, from the left and from the top of a picture. */
  | { kind: 'spot' }
  /** Which of these, and in what order. */
  | { kind: 'list'; options: readonly (readonly [string, string])[]; least?: number }
  /** Short texts, one under the other. */
  | { kind: 'lines'; most: number; longest: number }
)
const num = (label: string, built: number, [min, max, step]: readonly [number, number, number], o: { unit?: string; help?: string } = {}): Field<number> => ({ kind: 'number', label, built, min, max, step, ...o })
const yes = (label: string, built: boolean, help?: string): Field<boolean> => ({ kind: 'switch', label, built, ...(help ? { help } : {}) })
const one = <T extends string>(label: string, built: NoInfer<T>, options: readonly (readonly [T, string])[], help?: string): Field<T> => ({ kind: 'choice', label, built, options, ...(help ? { help } : {}) })
const words = (label: string, most: number, says: string, long = false): Field<string> => ({ kind: 'text', label, built: '', most, says, ...(long ? { long } : {}) })
const picture = (label: string, says: string): Field<string> => ({ kind: 'picture', label, built: '', says })
const bare = (kind: 'date' | 'link' | 'sound' | 'colour', label: string, says: string, help?: string): Field<string> => ({ kind, label, built: '', says, ...(help ? { help } : {}) })
const list = (label: string, options: readonly (readonly [string, string])[], says: string, help?: string): Field<readonly string[]> => ({ kind: 'list', label, built: [], options, says, ...(help ? { help } : {}) })
const lines = (label: string, most: number, longest: number, says: string, help?: string): Field<readonly string[]> => ({ kind: 'lines', label, built: [], most, longest, says, ...(help ? { help } : {}) })
const point = (label: string, says: string, help?: string): Field<readonly number[]> => ({ kind: 'point', label, built: [], says, ...(help ? { help } : {}) })
/** Times what was made. */
const TIMES = 'Of what the museum was made with, which is 1.'

/** Warmer and whiter, one word for all of them. */
const WARM = 'Below 0 whiter, above 0 more golden. 0: as made.'

/** The ids of things that are not worth bringing along for their names; tests/unit/sutradhar-settings.test.ts holds them against the code. */
/** The rooms one can enter (world/plan.ts, ZONES), written out: Sutradhar reads this file alone, without the engine. A new room is added here; a test compares the two. */
const ROOMS = (['link', 'chain', 'cymbals', 'round', 'copper', 'bronze', 'brass', 'thread', 'iron', 'bidri', 'silver', 'gold', 'gong', 'treasury', 'drawers', 'lamps', 'images', 'steps', 'dancer', 'table', 'house', 'counter', 'scales', 'blade', 'shield', 'struck', 'blown', 'necklace', 'mirror', 'heavens', 'hours', 'fire', 'ironworks', 'carillon', 'bazaar', 'hold'] as const).map((id) => [id, NAMES[id]] as const)
/** The places to play and the stall, joined ones only; each has its seal once its floor is open (world/plan.ts, EVERY_STATION). */
const PLAYED: [string, string][] = [['game-strike', 'Strike'], ['game-pour', 'Pour'], ['game-raise', 'Raise'], ['game-chase', 'Chase'], ['game-thread', 'Lay the thread'], ['game-inlay', 'Let in the silver'], ['game-wire', 'Draw the wire'], ['game-coin', 'Strike the coin'], ['market', 'The stall of the Bazaar']]
/** The stops of the short tour (tour/stops.ts), written out like the rooms; a test compares the two. */
const STOPS = ([['link', 'The last link'], ['chain', 'The Chain'], ['gate', 'The gate with the cymbals'], ['hollow', 'The hollow under the bell'], ['copper', 'The Copper Bell'], ['round', 'The Round'], ['gong', 'The gong'], ['ride', 'Up on the gong'], ['images', 'The images'], ['steps', 'The steps'], ['leaves', 'The leaves before the dancer'], ['dancer', 'The dancer']] as const)
type StopId = (typeof STOPS)[number][0]
/** A line for each stop. */
const each = <P extends string, T>(p: P, of: (name: string) => Field<T>, but: readonly StopId[] = []) => Object.fromEntries(STOPS.filter(([id]) => !but.includes(id)).map(([id, name]) => [`${p}.${id}`, of(name)])) as Record<`${P}.${StopId}`, Field<T>>
/** Whoever comes in passes through these, and the way up goes through the gong; everything else can be reached without the others. */
const THROUGH = ['link', 'chain', 'cymbals', 'round', 'gong']
const TONGUES = LANGUAGES.map((l) => [l.id, l.name] as const)
const named = (l: readonly { id: string; label: string }[]) => l.map((x) => [x.id, x.label] as const)
const CATEGORIES = named(goods.CATEGORIES), KINDS = named(goods.KINDS), STONES = named(goods.STONES), FINISHES = named(goods.FINISHES)
const WALK = 'Rooms and works by their ids, one under the other, in their order: copper, gong, 6862a3c6, dancer.'

export const SETTINGS = {
  rooms: { name: 'Rooms', heading: 'Rooms', fields: {
    light: num('Brightness of the room', 1, [0.4, 2, 0.05], { help: `Everything built in it and the works in it. What is outside, and what is seen through a door, stays. ${TIMES}` }),
    exposure: num('Exposure of the picture', 1, [0.5, 2, 0.05], { help: `How far the eye opens for whoever stands there, for what is seen through its doors too. ${TIMES}` }),
    colour: num('Warmth of the picture', 0, [-1, 1, 0.1], { help: WARM }),
    lamps: num('Strength of the lamps on the works', 1, [0, 2, 0.05], { help: `0: off. ${TIMES}` }),
    lampsWarmth: num('Warmth of the lamps on the works', 0, [-1, 1, 0.1], { help: WARM }),
    sounds: num('Loudness of the room’s own sounds', 1, [0, 2, 0.05], { help: `Wind, hum, flames and small bells. ${TIMES}` }),
    echo: num('Echo of the room', 1, [0, 1.5, 0.05], { help: TIMES }),
    name: words('Name of a room', 60, 'its own name'),
    line: words('The line under its name', 160, 'its own line'),
    about: words('What is told about a room', 1200, 'its own text', true),
    spoken: bare('sound', 'Recording of what is told about a room', 'the voice of the device', 'Heard in the guided tour. Set it for each language.'),
    closed: list('Rooms closed at present', ROOMS.filter(([id]) => !THROUGH.includes(id)), 'none', 'Nobody comes in, on foot or by the map, and the tour passes them over. With the Ring of Lamps go the rooms one reaches only from it, with the Treasury the Bazaar. For one level of quality: closed on such devices only.'),
    arrive: point('Where one arrives', 'as built', 'When one chooses the room on the map. Where nobody can stand, it is as built.'),
    turn: num('Turned on arriving by', 0, [-180, 180, 5], { unit: '°', help: 'Above 0 to the right.' }),
    order: list('Order of the rooms in lists', ROOMS, 'as one walks', 'On the map, in the panel and on the page to read. Rooms that are not named here follow in their own order.'),
    figures: yes('Figures of people outside the bell', false, 'Still figures on the bridge, before the entrance and on the Lip. Off, their file is not fetched.'),
  } },
  sky: { name: 'Sky', heading: 'Sky', fields: {
    sun: num('Brightness round the sun', 1, [0.2, 2, 0.05], { help: `As one sees it in the sky. Its light on the great bell was made with the building. ${TIMES}` }),
    sunset: num('Glow of the evening', 1, [0, 2, 0.05], { help: `The side of the sky where the sun goes down. 0: dark. ${TIMES}` }),
    clouds: num('Veil of cloud over the sky', 0, [0, 1, 0.05], { help: '0: the sky as made.' }),
    wind: num('Speed of the clouds below', 1, [0, 6, 0.25], { help: `0: they stand. Where a room brings its own picture of the sky, its clouds stand always. ${TIMES}` }),
    place: one('Whose sun is shown', 'visitor', [['visitor', 'That of each visitor’s own place'], ['museum', 'That of the place set here']], 'With a place set here, visitors are not offered their own.'),
    lat: num('Place set here: north', 22.32, [6, 37, 0.01], { unit: '°', help: 'Latitude, in India. Kharagpur is 22.32.' }),
    lon: num('Place set here: east', 87.31, [68, 98, 0.01], { unit: '°', help: 'Longitude, in India. Kharagpur is 87.31.' }),
    moon: num('Size of the moon', 1, [0.5, 2, 0.1], { help: `Only its face: the light of the night stays. ${TIMES}` }),
    moonPhase: one('Phase of the moon', 'full', [['full', 'Always full'], ['real', 'As it is tonight'], ['half', 'Half'], ['crescent', 'Crescent']], 'Only its face: the light of the night stays.'),
    rain: yes('Visitors may choose rain and storm', true, 'Off: the sky is always clear, by a link too.'),
    weather: one('Weather a visit begins with', 'clear', [['clear', 'Clear'], ['rain', 'Rain'], ['storm', 'Storm']], 'A link that names one goes first, and each visitor can change it.'),
  } },
  walking: { name: 'Walking', heading: 'Walking', fields: {
    speed: num('Speed of walking', 3.1, [0.6, 4, 0.05], { unit: 'm/s' }),
    run: num('Speed of running', 5.9, [1, 8, 0.1], { unit: 'm/s', help: 'With the shift key, or the stick pushed to its edge.' }),
    eyes: num('Height of the eyes', 1.62, [1.1, 1.74, 0.01], { unit: 'm', help: 'Lower: as a child, or from a wheelchair.' }),
    soft: num('Softness of turning', 1, [0.3, 4, 0.1], { help: `How slowly the view follows the hand. ${TIMES}` }),
    click: yes('A click on the floor walks there', true),
    ripple: yes('Ripples where one clicked', true),
    look: num('Speed of looking round', 1, [0.4, 2.5, 0.1], { help: `With the mouse, a finger or a gamepad. ${TIMES}` }),
    turnKeys: num('Speed of turning with the arrow keys', 1.6, [0.5, 3, 0.1], { unit: 'radians a second' }),
    wide: num('How much one sees at once', 60, [45, 75, 1], { unit: '°', help: 'From top to bottom, on foot. Above 65 things at the edge look stretched.' }),
    jump: yes('Jumping', true),
    gong: num('Speed of the gong that carries visitors', 1, [0.4, 1.6, 0.05], { help: TIMES }),
    still: yes('Less movement from the start', false, 'Each visitor can change it in Help. A device that asks for it always gets it.'),
    touch: yes('The stick on a telephone', true, 'Without it one walks by touching the floor.'),
    buzz: yes('Trembling of the telephone', true),
    headsetTurn: one('Turning in a headset', 'steps', [['steps', 'In steps'], ['smooth', 'Smoothly']], 'In steps is easier on the stomach.'),
  } },
  quality: { name: 'Quality', heading: 'Quality', fields: {
    start: one('Quality at the start', 'auto', [['auto', 'What the device can do'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], 'Never more than the device can do. A visitor’s own choice goes first.'),
    startPhone: one('Quality at the start on telephones', 'auto', [['auto', 'What the device can do'], ['low', 'Low'], ['medium', 'Medium']], 'Never more than the device can do. A visitor’s own choice goes first.'),
    finest: yes('Ultra can be chosen', true),
    glow: num('Glow of bright things', 1, [0, 3, 0.1], { help: TIMES }),
    sharp: num('Sharpness', 1, [0.6, 1.5, 0.05], { help: `Dots drawn for each dot of the page, at most as many as the screen has. More is slower. ${TIMES}` }),
    grade: num('Contrast of the picture', 1, [0.8, 1.25, 0.01], { help: TIMES }),
  } },
  sound: { name: 'Sound', heading: 'Sound', fields: {
    on: yes('Sound is on when one enters', true),
    all: num('Loudness of everything', 1, [0, 1.25, 0.05], { help: `On top of this each visitor has a control of their own. ${TIMES}` }),
    steps: num('Footsteps', 1, [0, 2, 0.05], { help: `0: none. ${TIMES}` }),
    wind: num('Wind', 1, [0, 2, 0.05], { help: `Round the bell and in the chain. ${TIMES}` }),
    bells: num('Bells, cymbals and the gong', 1, [0, 1.5, 0.05], { help: `Those one strikes and those that ring by themselves. ${TIMES}` }),
    crickets: num('Crickets at night', 1, [0, 2, 0.05], { help: `0: none. ${TIMES}` }),
    rain: num('Rain', 1, [0, 2, 0.05], { help: `0: none. ${TIMES}` }),
    thunder: num('Thunder', 1, [0, 1.5, 0.05], { help: `0: none. ${TIMES}` }),
    work: num('Tools and fire of the workshop', 1, [0, 2, 0.05], { help: `The melt, the furnace, the hammers below, and the games. 0: none. ${TIMES}` }),
    guide: yes('The film and the guided walk begin with a voice', false, 'The voice of the visitor’s device.'),
    pace: num('Speed of the voice', 1, [0.6, 1.4, 0.05], { help: TIMES }),
    voice: one('Which voice speaks', 'any', [['any', 'The device’s own'], ['female', 'A woman’s, where there is one'], ['male', 'A man’s, where there is one']]),
    captions: yes('What is heard is written, from the start', false, 'Each visitor can change it.'),
    captionStay: num('How long such a line stays', 4, [2, 12, 0.5], { unit: 's' }),
    echo: yes('Visitors may hear their own voice in the gong', true, 'A button in the card of the gong. The microphone opens only after a press on it, and the voice stays on the visitor’s device. Off: no button.'),
    hush: num('How far everything falls while somebody speaks', 1, [0, 1.5, 0.05], { help: `0: not at all. ${TIMES}` }),
  } },
  works: { name: 'Works', heading: 'Works', fields: {
    spoken: bare('sound', 'Recording of its text', 'the voice of the device', 'Set it for each language.'),
    lampStrength: num('Strength of its lamp', 1, [0, 3, 0.05], { help: `On top of what is set for the room. ${TIMES}` }),
    lampWarmth: num('Warmth of its lamp', 0, [-1, 1, 0.1], { help: `On top of what is set for the room. ${WARM}` }),
    finish: num('Shine of its surface', 1, [0.4, 2.5, 0.05], { help: `Above 1 it is brighter and sharper, below 1 duller. ${TIMES}` }),
    tint: bare('colour', 'Colour laid over its metal', 'as made', 'White changes nothing; a light brown makes it older.'),
    lamp: yes('Its lamp', true, 'Off: only the light of the room is on it. Works without a lamp of their own stay as they are.'),
    press: one('What a press on it does', 'panel', [['panel', 'Opens its text'], ['closer', 'Opens it to turn and come very near'], ['none', 'Nothing']]),
    from: bare('date', 'Shown from', 'always', 'The first day, in India.'),
    until: bare('date', 'Shown until', 'always', 'The last day, in India.'),
    order: num('Place in lists', 0, [-50, 50, 1], { help: 'Below 0 it comes earlier, above 0 later.' }),
    related: lines('Works that belong with it', 6, 80, 'none', 'Their ids, one under the other. Its panel leads to them.'),
    sale: bare('link', 'Where it can be bought', 'nowhere, or the bazaar of the museum', 'Its panel gets a button that opens this address.'),
  } },
  walks: { name: 'Walks', heading: 'Guided walks', fields: {
    on: yes('Offer the guided tour', true),
    main: list('The short tour: its stops, and their order', STOPS, 'all, as made', 'A stop that is not named is left out. Its words are among the words of the museum.'),
    long: lines('The long tour: its stops', 160, 80, 'every ring, as made', WALK),
    ...each('stay', (n) => num(`Least time at this stop: ${n}`, 0, [0, 120, 1], { unit: 's', help: '0: as long as its words need. It is never shorter than what happens there, nor than its voice.' }), ['ride']),
    ...each('voice', (n) => bare('sound', `Recording for this stop: ${n}`, 'the recording of its room, or the voice of the device', 'Set it for each language.')),
    first: lines('Another walk: its stops', 60, 80, 'none', WALK),
    firstName: words('Another walk: its name', 40, 'it is not offered without a name'),
    second: lines('A second walk: its stops', 60, 80, 'none', WALK),
    secondName: words('A second walk: its name', 40, 'it is not offered without a name'),
    third: lines('A third walk: its stops', 60, 80, 'none', WALK),
    thirdName: words('A third walk: its name', 40, 'it is not offered without a name'),
    film: yes('Offer the film', true),
    aloft: yes('Offer the view from above', true),
    views: list('High places to look down from', [['whole', 'The whole bell'], ['bells', 'Over the eight bells']], 'both'),
    moments: list('Moments shown in the help', [['arrival', 'The arrival'], ['whole', 'The whole bell'], ['up', 'Up the shaft'], ['lamps', 'The lamps'], ['dancer', 'Before the dancer']], 'all'),
    photoPlaces: list('Good views for photographs', [['whole', 'The whole bell'], ['chain', 'On the chain'], ['gate', 'The gate'], ['hollow', 'The hollow'], ['copper', 'The copper bell'], ['bidri', 'The bidri bell'], ['round', 'The Round'], ['up', 'Up the shaft'], ['images', 'The images'], ['dancer', 'The dancer']], 'all'),
  } },
  pictures: { name: 'Pictures', heading: 'Pictures', fields: {
    focus: { kind: 'spot', label: 'Most important place of a picture', built: [], says: 'as made', help: 'It stays in sight wherever the picture is cut to fit.' } as Field<readonly number[]>,
  } },
  games: { name: 'Games', heading: 'Games', fields: {
    passport: yes('The passport and its seals', true),
    stamps: list('Seals of the passport', [...ROOMS, ...PLAYED], 'all'),
    trail: yes('Trail for families and schools', true),
  } },
  map: { name: 'Map', heading: 'Map', fields: {
    open: one('Map at the start', 'wide', [['wide', 'Open on wide screens'], ['open', 'Open'], ['closed', 'Closed']]),
    view: one('The map at first sight', 'dial', [['dial', 'The dial'], ['plan', 'The plan'], ['near', 'Only what is near']], 'Until a visitor chooses another view.'),
    letters: num('Size of the names on the map', 1, [0.7, 1.4, 0.05], { help: `A name that no longer fits is left out. ${TIMES}` }),
    label: words('Short name of a room on the map', 24, 'its own short name'),
    colours: bare('colour', 'Colour of the rooms on the map', 'as made'),
    here: bare('colour', 'Colour of the visitor on the map', 'as made'),
    span: num('How much the small map shows', 1, [0.6, 1.8, 0.05], { help: `Above 1 more, and smaller. ${TIMES}` }),
    menu: list('Entries of the side panel, and their order', [['works', 'Works'], ['kept', 'Your favourites'], ['closer', 'Look closely'], ['todo', 'Things to do'], ['passport', 'Your passport'], ['guide', 'Guided tour'], ['aloft', 'Seen from above'], ['trail', 'The trail'], ['film', 'The film'], ['india', 'The gate'], ['plan', 'The whole plan'], ['games', 'Games'], ['quality', 'Picture quality'], ['map', 'Kind of map'], ['sound', 'Sound'], ['moments', 'Moments'], ['photo', 'Take a photograph'], ['card', 'A card to send'], ['view', 'Save the view'], ['link', 'A link to this place'], ['live', 'Visits together'], ['book', 'Guest book'], ['account', 'Account'], ['headset', 'Headset'], ['exhibitions', 'Other exhibitions']], 'all', 'Help always stays.'),
    side: yes('The side panel', true, 'Off: its button goes; what is in the toolbar stays.'),
    hints: yes('Hints after entering', true),
  } },
  home: { name: 'Home page', heading: 'Home page', fields: {
    news: words('Notice above everything', 300, 'none', true),
    newsFrom: bare('date', 'Notice from', 'at once', 'The first day, in India.'),
    newsUntil: bare('date', 'Notice until', 'it is taken away', 'The last day, in India.'),
    newsLink: bare('link', 'The notice leads to', 'nowhere'),
    picture: picture('Picture at the top', 'the great bell above the clouds'),
    film: yes('Film at the top', true, 'Another picture at the top stands there without the film.'),
    sections: list('What stands over the picture, and in what order', [['kicker', 'The small line'], ['text', 'The text'], ['go', 'The two buttons'], ['facts', 'The three facts']], 'all, as made', 'The name of the museum and the way in always stay.'),
    page: list('Sections, and their order', [['about', 'About'], ['spaces', 'Rooms'], ['experience', 'What one can do'], ['visit', 'How to visit'], ['access', 'For everyone'], ['partners', 'Partners'], ['closing', 'The end']], 'all, as made'),
    cards: list('Cards of rooms, and their order', [['outside', 'The Chain'], ['lip', 'The Lip'], ['round', 'The Round'], ['fire', 'The Fire'], ['hold', 'The Hold'], ['copper', 'The Copper Bell'], ['bronze', 'The Bronze Bell'], ['brass', 'The Brass Bell'], ['thread', 'The Thread Bell'], ['iron', 'The Iron Bell'], ['bidri', 'The Bidri Bell'], ['silver', 'The Silver Bell'], ['gold', 'The Gold Bell'], ['house', 'The House'], ['market', 'Market'], ['field', 'Field'], ['voice', 'Voice'], ['body', 'The Body'], ['sky', 'Sky'], ['lamp', 'The Lamp'], ['crown', 'The Dancer']], 'all, in their groups', 'A room that is not open has no card.'),
    features: list('Cards of what one can do, and their order', [['bell', 'The great bell'], ['sound', 'Striking a bell'], ['india', 'Map of India'], ['gong', 'The gong'], ['echo', 'One’s own voice in the gong'], ['terrace', 'The terrace above the clouds'], ['film', 'The film'], ['guide', 'The guided tour'], ['map', 'The map'], ['aloft', 'Seen from above'], ['headset', 'Headset'], ['piece', 'One work'], ['closer', 'Very near'], ['coins', 'Old coins'], ['games', 'Games'], ['pour', 'The game Pour'], ['raise', 'The game Raise'], ['chase', 'The game Chase'], ['bowl', 'The game Lay the thread'], ['inlay', 'The game Let in the silver'], ['wire', 'The game Draw the wire'], ['coin', 'The game Strike the coin'], ['trail', 'Find the animals'], ['passport', 'Passport'], ['night', 'The night'], ['views', 'Good views'], ['photo', 'Photographs']], 'all, in their groups'),
    tips: list('Tips while the museum loads', [['1', 'Strike a bell with B'], ['2', 'Look up from the gong'], ['3', 'Press H for every key'], ['4', 'The gong rises in 24 seconds'], ['5', 'Click the floor to walk'], ['6', 'Two ways up inside the wall'], ['7', 'Any work opens near by'], ['8', 'The short tour']], 'all'),
  } },
  bazaar: { name: 'Bazaar', heading: 'Bazaar', fields: {
    on: yes('The bazaar is open', true, 'Off: its pages say so, and nothing can be asked for or paid.'),
    order: num('Place of a thing on the shelf', 0, [-50, 50, 1], { help: 'Below 0 it comes earlier, above 0 later.' }),
    categories: list('Kinds of goods to choose from', CATEGORIES, 'all', 'The buttons above the shelves. Things of a kind left out stay among all the others.'),
    orders: list('What can be ordered to be made', KINDS, 'all'),
    stones: list('Materials to choose from', STONES, 'all'),
    finishes: list('Surfaces to choose from', FINISHES, 'all'),
    tallest: num('Greatest height that can be ordered', 300, [20, 300, 10], { unit: 'cm' }),
    delivery: words('Words on delivery and payment', 400, 'Nothing is paid here. Send what you are interested in, and the workshop replies with price and delivery.', true),
  } },
  visitors: { name: 'Visitors', heading: 'Visitors', fields: {
    comments: yes('Guest book', true, 'Off: nobody sees or writes any. What was written stays kept.'),
    commentsHeld: yes('Entries wait until somebody has read them', true, 'Off: an entry is seen at once. Those of accounts without a proved address wait all the same.'),
    commentsLongest: num('Longest entry', 1000, [100, 1000, 50], { unit: 'letters' }),
    badWords: lines('More words that are masked', 200, 40, 'none', 'Beside the museum’s own list, in the talk of visits together.'),
    enquiries: yes('Enquiries to the bazaar', true, 'Off: things can be looked at, not asked for.'),
    share: yes('Cards and links to send', true),
    photo: yes('Taking photographs', true),
    live: yes('Visits together', true, 'One sees other visitors and can talk.'),
    liveMost: num('How many visitors one sees', 40, [1, 40, 1]),
    school: yes('Visits led by a guide of the museum', true),
    contrast: yes('Strong contrast from the start', false, 'Each visitor can change it in Help.'),
    large: yes('Larger letters from the start', false, 'Each visitor can change it in Help.'),
    labels: yes('Name of the work one stands at', true, 'Each visitor can change it in Help.'),
    counting: yes('Visits are counted', true, 'Off: nothing of a visit is sent or kept.'),
    countingDays: num('Days for which counts are kept', 0, [0, 730, 1], { help: '0: as set in the museum’s own office, 180 to begin with.' }),
  } },
  languages: { name: 'Languages', heading: 'Languages', fields: {
    list: list('Languages in the menu, and their order', TONGUES, 'all', 'English is always there.'),
    start: one('Language at the start', 'en', [...TONGUES, ['device', 'That of the device']] as readonly (readonly [string, string])[], 'A visitor’s own choice, and that of a link, go first.'),
    state: one('State of the texts', 'made', [['made', 'As noted in the museum'], ['draft', 'A draft; the museum says so'], ['read', 'Read by a person']]),
  } },
  look: { name: 'Look', heading: 'Look of the panels', fields: {
    accent: bare('colour', 'Colour of buttons and links', 'as made'),
    paper: bare('colour', 'Colour of the panels', 'as made', 'Light enough for dark letters.'),
    ink: bare('colour', 'Colour of the letters', 'as made', 'Strong contrast, when a visitor asks for it, goes before these.'),
    corners: num('Roundness of corners', 1, [0, 3, 0.25], { help: `0: sharp. ${TIMES}` }),
    headings: one('Letters of the headings', 'own', [['own', 'As made'], ['georgia', 'Georgia'], ['plain', 'Plain']]),
    letters: one('Letters of the text', 'own', [['own', 'As made'], ['georgia', 'Georgia'], ['plain', 'Plain']]),
    logo: picture('First logo', 'DC Handicrafts'),
    logoSecond: picture('Second logo', 'IIT Kharagpur'),
  } },
  search: { name: 'Search engines', heading: 'Search engines and links', fields: {
    title: words('Title', 70, 'the museum’s own title'),
    description: words('Description', 200, 'the museum’s own description', true),
    picture: picture('Picture of a shared link', 'the museum’s own picture'),
    found: yes('Search engines may list the museum', true),
    forward: lines('Old addresses that lead to new ones', 100, 300, 'none', 'One in each line: /old-page /new-page.'),
  } },
  /** Every text of the walk and of the pages, the home page with them, by its key; what they say as made is in settings.ts, which the museum's page does not load. */
  words: { name: 'Words of buttons, menus and hints', heading: 'Words of buttons, menus and hints', fields: {} as Record<string, Field<string>> },
  front: { name: 'Words and pictures of the home page', heading: 'Words and pictures of the home page', fields: {} as Record<string, Field<string>> },
}

type All = typeof SETTINGS
export type Group = keyof All
type Fields<G extends Group> = All[G]['fields']
type Of<X> = X extends { built: infer T } ? T : never
export type Any = Field<number> | Field<boolean> | Field<string> | Field<readonly string[]> | Field<readonly number[]>
type Name = { [G in Group]: `${G}.${keyof Fields<G> & string}` }[Group]
export type Reach = 'room' | 'work' | 'lang' | 'hour' | 'quality'

/** What else than the museum and an exhibition a line can be set for. */
export const REACH: Partial<Record<Name, readonly Reach[]>> = {
  'rooms.light': ['room', 'hour'], 'rooms.exposure': ['room', 'hour', 'quality'], 'rooms.colour': ['room', 'hour'], 'rooms.lamps': ['room', 'hour'], 'rooms.lampsWarmth': ['room', 'hour'], 'rooms.sounds': ['room', 'hour'], 'rooms.echo': ['room'],
  'rooms.name': ['room', 'lang'], 'rooms.line': ['room', 'lang'], 'rooms.about': ['room', 'lang'], 'rooms.spoken': ['room', 'lang'], 'rooms.closed': ['quality'], 'rooms.arrive': ['room'], 'rooms.turn': ['room'],
  'works.spoken': ['work', 'lang'], 'works.lamp': ['work', 'hour'], 'works.lampStrength': ['work', 'hour'], 'works.lampWarmth': ['work', 'hour'], 'works.finish': ['work'], 'works.tint': ['work'], 'works.press': ['work'], 'works.from': ['work'], 'works.until': ['work'], 'works.order': ['work'], 'works.related': ['work'], 'works.sale': ['work'],
  // the sky is one program, in which each of the three hours has its own number (sutradhar/light.ts)
  'sky.sun': ['hour'], 'sky.sunset': ['hour'], 'sky.clouds': ['hour'],
  ...(Object.fromEntries(STOPS.map(([id]) => [`walks.voice.${id}`, ['lang']])) as Partial<Record<Name, readonly Reach[]>>), 'pictures.focus': ['work'],
  'walks.firstName': ['lang'], 'walks.secondName': ['lang'], 'walks.thirdName': ['lang'],
  'map.label': ['room', 'lang'],
  'home.news': ['lang'], 'home.newsFrom': ['lang'], 'home.newsUntil': ['lang'], 'home.newsLink': ['lang'], 'home.sections': ['lang'], 'home.page': ['lang'], 'home.picture': ['lang'], 'home.film': ['lang'], 'home.cards': ['lang'], 'home.features': ['lang'], 'home.tips': ['lang'], 'bazaar.order': ['work'],
  'languages.state': ['lang'],
  'search.title': ['lang'], 'search.description': ['lang'],
  // each level is made up once, when the museum opens, so these are read for it
  'quality.glow': ['quality'], 'quality.sharp': ['quality'], 'quality.grade': ['quality'],
  'sound.steps': ['room'], 'sound.wind': ['room', 'hour'], 'sound.bells': ['room'], 'sound.crickets': ['room'], 'sound.rain': ['room', 'hour'], 'sound.thunder': ['room', 'hour'], 'sound.work': ['room', 'hour'], 'sound.pace': ['lang'], 'sound.voice': ['lang'],
}

/** Lines that belong to one work, room or stop and mean nothing for the whole museum. */
export const ONLY: ReadonlySet<string> = new Set<Name>(['rooms.name', 'rooms.line', 'rooms.about', 'rooms.spoken', 'rooms.arrive', 'rooms.turn', 'works.spoken', 'works.from', 'works.until', 'works.order', 'works.related', 'works.sale', 'map.label', 'bazaar.order', 'pictures.focus'])

/** Every line by its key. */
export const LINES: ReadonlyMap<string, Any> = new Map(Object.entries(SETTINGS).flatMap(([g, { fields }]) => Object.entries(fields as unknown as Record<string, Any>).map(([f, x]) => [`${g}.${f}`, x] as const)))

/** A text of the words or of the home page, whatever it is called. */
const WORD = words('Text', 4000, 'as made', true)
const LANG: readonly Reach[] = ['lang']
const TEXT = /^(words|front)\.\S+$/
export const lineOf = (key: string): Any | undefined => LINES.get(key) ?? (TEXT.test(key) ? WORD : undefined)

/** What is wrong with a value, in a sentence for the curator; null: nothing. */
export function wrong(f: Any, v: unknown): string | null {
  switch (f.kind) {
    case 'number': return typeof v === 'number' && v >= f.min && v <= f.max ? null : `“${f.label}” is a number from ${f.min} to ${f.max}.`
    case 'switch': return typeof v === 'boolean' ? null : `“${f.label}” is on or off.`
    case 'choice': return f.options.some(([o]) => o === v) ? null : `“${f.label}” is one of: ${f.options.map(([, l]) => l).join(', ')}.`
    case 'text': return typeof v === 'string' && v.length <= f.most ? null : `“${f.label}” has at most ${f.most} letters.`
    // of this website, or by https: search engines and messengers fetch it
    case 'picture': case 'sound': return typeof v === 'string' && v.length <= 500 && (v === '' || /^(\/(?!\/)|https:\/\/)[^\s"'<>\\]+$/.test(v)) ? null : `“${f.label}” is a ${f.kind === 'sound' ? 'recording' : 'picture'} of the museum’s files.`
    case 'colour': return typeof v === 'string' && /^(#[0-9a-f]{6})?$/i.test(v) ? null : `“${f.label}” is a colour, like #c08040.`
    case 'date': return typeof v === 'string' && (v === '' || (/^\d{4}-\d\d-\d\d$/.test(v) && new Date(`${v}T00:00:00Z`).toJSON()?.startsWith(v))) ? null : `“${f.label}” is a day, like 2027-01-31.`
    case 'link': return typeof v === 'string' && v.length <= 500 && (v === '' || /^(\/(?!\/)|https:\/\/)[^\s"'<>\\]+$/.test(v)) ? null : `“${f.label}” is an address that begins with https://.`
    case 'point': return Array.isArray(v) && (v.length === 0 || v.length === 3) && v.every((x) => typeof x === 'number' && Math.abs(x) < 1000) ? null : `“${f.label}” is three numbers, in metres.`
    case 'spot': return Array.isArray(v) && (v.length === 0 || v.length === 2) && v.every((x) => typeof x === 'number' && x >= 0 && x <= 1) ? null : `“${f.label}” is two numbers from 0 to 1.`
    case 'list': return Array.isArray(v) && v.length >= (f.least ?? 0) && new Set(v).size === v.length && v.every((x) => f.options.some(([o]) => o === x)) ? null : `“${f.label}” is ${f.least ? `at least ${f.least}` : 'any'} of: ${f.options.map(([, l]) => l).join(', ')}.`
    case 'lines': return Array.isArray(v) && v.length <= f.most && v.every((x) => typeof x === 'string' && x.length <= f.longest) ? null : `“${f.label}” is at most ${f.most} lines of ${f.longest} letters.`
  }
}
/** Only what this museum reads and can use; what is wrong counts as not set, and the next nearest holds. undefined: nothing. */
export function cleanRows(raw: unknown, line: (key: string) => Any | undefined = lineOf): Row[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out = (raw as Partial<Row>[]).flatMap((r) => {
    if (!r || typeof r !== 'object' || typeof r.scope !== 'string' || typeof r.key !== 'string' || r.json === undefined || r.json === null) return []
    const f = line(r.key), at = readScope(r.scope), far = TEXT.test(r.key) ? LANG : REACH[r.key as Name]
    if (!f || !at || wrong(f, r.json) || Object.keys(at).some((k) => k !== 'exhibition' && !far?.includes(k as Reach)) || (ONLY.has(r.key) && !at.room && !at.work)) return []
    return [{ scope: r.scope, key: r.key, json: r.json }]
  })
  return out.length ? out : undefined
}

let rows: readonly Row[] = []
/** Whether anything is set at all. Without it nothing is asked for, multiplied or copied. */
export const touched = () => rows.length > 0
let here: At = {}
let turn = 0
const found = new Map<string, unknown>()
/** What the page brought, and again what came with the content. */
export function hold(v: readonly Row[] | undefined) {
  rows = v ?? []
  found.clear()
  turn++
}
/** Where the visitor is now: the scene says so whenever it changes. */
export function stand(at: At) {
  if (!Object.entries(at).some(([k, v]) => here[k as keyof At] !== v)) return
  here = { ...here, ...at }
  if (!rows.length) return
  found.clear()
  turn++
}
export const held = (): readonly Row[] => rows
/** Another number each time a setting without a place of its own may have become another. */
export const settingsTurn = () => turn
/**
 * Texts and recordings of which the museum has a translation or a voice in every language: set without a language they are the English
 * ones, and the others keep their own. Not so what has none beside it: the notice, and the names of walks that were added.
 */
const ENGLISH = /^(words\.|front\.(?!picture\.)|(rooms\.(name|line|about|spoken)|works\.spoken|walks\.voice\.\w+|map\.label|search\.(title|description))$)/
const near = (from: readonly Row[], key: string, at: At) => nearest(at.lang && at.lang !== 'en' && ENGLISH.test(key) ? from.filter((r) => r.key === key && readScope(r.scope)?.lang) : from, key, at)
/** The same from rows of one's own, for the server: everything about the place is said. */
export function settingIn<G extends Group, F extends keyof Fields<G> & string>(from: readonly Row[], group: G, field: F, at: At): Of<Fields<G>[F]> {
  return (near(from, `${group}.${field}`, at)?.json ?? (SETTINGS[group].fields as unknown as Record<string, Any>)[field]?.built ?? '') as Of<Fields<G>[F]>
}
export function setting<G extends Group, F extends keyof Fields<G> & string>(group: G, field: F, at?: At): Of<Fields<G>[F]> {
  const built = (SETTINGS[group].fields as unknown as Record<string, Any>)[field].built
  if (!rows.length) return built as Of<Fields<G>[F]>
  const key = `${group}.${field}`
  if (at) return (near(rows, key, { ...here, ...at })?.json ?? built) as Of<Fields<G>[F]>
  if (!found.has(key)) found.set(key, near(rows, key, here)?.json ?? built)
  return found.get(key) as Of<Fields<G>[F]>
}
