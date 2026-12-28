/**
 * Every picture the home page asks for: what is photographed and from where. home.mjs takes them, app/page.tsx shows them, and tests/unit/landing.test.ts holds the two together.
 * The bells, the storeys above and the Fire had their pictures before (public/brand/landing); `again` marks those of them that are taken anew only when they are asked for by name.
 */

/** `at`: x, z, the way one looks (compass), up or down, the floor. `lens`: the angle of view from top to bottom. `room`: where the page is opened, so that this room is fetched first. `gong`: the storey where the gong stands, or `dock`, where it closes the floor of the Crown. `hour`: another than the evening; it has to be one that visitors may choose.
 * `works`: the places on which every work must be there to see, `built`: the pieces that must be packed and open, or there is nothing to photograph yet. */
export const SHOTS = [
  // the first picture, wide and tall: the great bell from the first link of the chain
  { name: 'hero-gold', room: 'link', at: [0, 150, 0, 6, 0], lens: 60, w: 1920, h: 1080 }, { name: 'hero-gold-tall', room: 'link', at: [0, 150, 0, 12, 0], lens: 78, w: 900, h: 1400 },
  // rooms
  { name: 'outside', room: 'chain', at: [0, 128, 0, 5, 0], lens: 64 }, { name: 'hold', room: 'hold', at: [0, -29.2, 0, 2.1, 0], lens: 46, built: ['hold-bridge', 'hold-engine'] }, { name: 'lip', room: 'bazaar', at: [-32.66, 53.29, 68, -10, 15.4], lens: 50, built: ['lip'] }, { name: 'round', room: 'round', at: [0, 17.6, 77, 4, 0], lens: 80 }, { name: 'field', room: 'blade', at: [15.78, -4.53, 267.42, 1.59, 20.8], lens: 84 },
  // places to look for, and the headset's view at the height of the eyes
  { name: 'f-india', room: 'cymbals', at: [3.2, 58, 270, 14, 0], lens: 72, h: 1000 }, { name: 'f-gong', room: 'link', at: [4.2, 7.4, 346.2, 32.16, 40.4], lens: 58, h: 1000, gong: 'body', built: ['shaft-body', 'shaft-sky', 'shaft-lamp'] },
  { name: 'f-lip', room: 'carillon', at: [60.46, -12.3, 171, 4, 15.4], lens: 52, h: 1000, built: ['lip'] }, { name: 'f-coins', room: 'counter', at: [7.442, -19.041, 21.4, -29, 15.4], lens: 40, h: 1000, works: 'market-counter-maurya-' }, { name: 'f-headset', room: 'copper', at: [-11.183, 36.301, 174, -3.6, 0], lens: 80, h: 1000 },
  { name: 'f-bell', room: 'link', at: [0, 150, 0, 6, 0], lens: 60, h: 1000, again: true },
  { name: 'f-night', room: 'dancer', at: [0, 9.3, 339, 12, 64.82], lens: 54, w: 1280, h: 720, hour: 'night', gong: 'dock', built: ['crown', 'outside'] },
]
/** With the museum's own panels over the picture: what one sees while doing it. `needs`: what has to be there, or it is no picture of it. */
export const PANELS = [
  { name: 'f-walk', link: '?at=-4.204,-30.655,294,7,0' }, { name: 'f-sound', link: '?at=-33.421,-10.416,336,6,0', act: 'strike', needs: '.sk [role="status"]', again: true },
  { name: 'f-film', link: '?tour', act: 'film' }, { name: 'f-guide', link: '?guided=3', act: 'stop' }, { name: 'f-map', link: '?at=-11.183,36.301,174,-3.6,0', act: 'map', needs: '.st-map[data-style="dial"][data-view="dial"]', again: true },
  { name: 'f-languages', link: '?at=-18.757,24.455,159,6,0', act: 'languages', needs: '.ui-lang [role="menu"]', again: true },
  { name: 'f-piece', link: '#object=55a10e60', needs: '.st-piece' }, { name: 'f-closer', link: '#object=81a15818', act: 'closer', needs: '.st-closer' }, { name: 'f-games', link: '#do=game-strike', again: true },
  { name: 'f-passport', link: '?at=-4.021,30.574,246,6,0', act: 'passport', needs: '[role="dialog"], dialog[open]' }, { name: 'f-views', link: '?room=round', act: 'views', needs: '.st-frames button[aria-pressed="true"]' }, { name: 'f-photo', link: '?at=10.639,25.684,157.5,6,0', act: 'photo', needs: '.ui-photo__bar' },
]
