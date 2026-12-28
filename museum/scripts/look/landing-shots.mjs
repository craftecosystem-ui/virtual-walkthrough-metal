/**
 * Every picture the home page asks for: what is photographed and from where. home.mjs takes them, app/page.tsx shows them, and tests/unit/landing.test.ts holds the two together.
 * The bells, the storeys above and the Fire had their pictures before (public/brand/landing); `again` marks those of them that are taken anew only when they are asked for by name.
 */

/** `at`: x, z, the way one looks (compass), up or down, the floor. `lens`: the angle of view from top to bottom (views.json has it across: 84 there is 54 here). `room`: where the page is opened, so that this room is fetched first. `gong`: the storey where the gong stands.
 * `works`: the places on which every work must be there to see, `built`: the pieces that must be packed and open, or there is nothing to photograph yet. `more`: other places for the same card, as name-2, name-3, to choose from; they never go onto the page by themselves. `renew`: there is a picture, but an old one. */
export const SHOTS = [
  // the first picture, wide and tall: the great bell from the first link of the chain
  { name: 'hero-gold', room: 'link', at: [0, 150, 0, 8, 0], lens: 60, w: 1920, h: 1080 }, { name: 'hero-gold-tall', room: 'link', at: [0, 150, 0, 12, 0], lens: 78, w: 900, h: 1400 },
  // rooms
  { name: 'outside', room: 'chain', at: [0, 90, 0, 7, 0], lens: 62 },
  { name: 'hold', room: 'hold', at: [0, -29.2, 0, 2.1, 0], lens: 46, built: ['hold-bridge', 'hold-engine'], more: [{ at: [0, -34, 0, -4, 0], lens: 64 }, { at: [-0.014, -52.1, 359.22, -2, 0], lens: 54 }] },
  { name: 'lip', room: 'carillon', at: [57.5, -23, 332.3, -3, 15.4], lens: 54, built: ['lip'], more: [{ at: [55.99, 23.19, 112.5, -6, 15.4], lens: 40 }, { at: [-55.99, 23.19, 247.5, -12, 15.4], lens: 44 }] },
  { name: 'round', room: 'round', at: [0, 17.6, 77, 4, 0], lens: 54, more: [{ at: [0, 17.6, 60, 4, 0], lens: 54 }, { at: [-13.5, 10.5, 330, 4, 0], lens: 54 }] },
  { name: 'field', room: 'blade', at: [15.78, -4.53, 267.42, 1.59, 20.8], lens: 57 },
  // places to look for, and the headset's view at the height of the eyes
  { name: 'f-india', room: 'cymbals', at: [3.2, 58, 270, 14, 0], lens: 72, more: [{ at: [3.2, 58, 270, 14, 0], lens: 54 }] },
  { name: 'f-gong', room: 'link', at: [4.2, 7.4, 346.2, 32.16, 40.4], lens: 58, gong: 'body', built: ['shaft-body', 'shaft-sky', 'shaft-lamp'], more: [{ at: [0, 7.6, 180, 0, 15.4], lens: 54, gong: 'market' }] },
  { name: 'f-lip', room: 'carillon', at: [60.46, -12.3, 171, 4, 15.4], lens: 52, built: ['lip'], more: [{ at: [40.87, -45.28, 42.07, -2, 15.4], lens: 48 }] },
  { name: 'f-coins', room: 'counter', at: [7.442, -19.041, 21.4, -29, 15.4], lens: 40, works: 'market-counter-maurya-', more: [{ at: [16.57, 3.5, 100.45, -15.38, 15.4], lens: 28 }] }, { name: 'f-headset', room: 'copper', at: [-11.183, 36.301, 174, -3.6, 0], lens: 60 },
  // of the eight animals of the trail: the sundial on a turtle in the Lip, and the weights with two bears in the Brass Bell
  { name: 'f-trail', room: 'carillon', at: [-56.842, -25.262, 240, -7, 15.4], lens: 40, built: ['lip'], works: 'lip-7', more: [{ at: [-57.771, -25.984, 205, -7, 15.4], lens: 40 }, { at: [-56.681, -24.096, 275, -7, 15.4], lens: 40 }, { at: [-30.553, -21.022, 216.5, -5, 0], lens: 42 }] },
  // the bell from the arrival by night, turned so far to the left that the moon stands free; taken once the night is open (HOURS_OPEN in src/metal/sky/sun.ts)
  { name: 'f-night', room: 'link', hour: 'night', at: [0, 150, 344, 14, 0], lens: 54, more: [{ at: [0, 150, 352, 14, 0], lens: 54 }, { at: [0, 128, 340, 16, 0], lens: 54 }] },
  { name: 'f-bell', room: 'link', at: [0, 150, 0, 6, 0], lens: 60, again: true },
]
/** What one sees while doing something. The museum's buttons and cards are never in these pictures; `over`: only this thing of the page lies over the room, which is dimmed behind it, and the picture is cut round it (`top`: only its upper part).
 * `needs`: what has to be there, or it is no picture of it. */
export const PANELS = [
  { name: 'f-walk', link: '?at=-4.204,-30.655,294,7,0' }, { name: 'f-sound', link: '?at=-33.421,-10.416,336,6,0', act: 'strike', needs: '.sk [role="status"]', again: true, renew: true },
  { name: 'f-film', link: '?tour', act: 'film' }, { name: 'f-guide', link: '?guided=3', act: 'stop' }, { name: 'f-map', link: '?at=-11.183,36.301,174,-3.6,0', act: 'map', needs: '.st-map[data-style="dial"][data-view="dial"]', over: '.st-map .mm-full', again: true },
  { name: 'f-languages', link: '?at=-18.757,24.455,159,6,0', act: 'languages', needs: '.ui-lang [role="menu"]', over: '.ui-lang [role="menu"]', again: true, renew: true },
  { name: 'f-aloft', link: '?room=link', act: 'aloft', needs: '.st-aloft__bar' },
  { name: 'f-piece', link: '#object=55a10e60', needs: '.st-piece' }, { name: 'f-closer', link: '#object=81a15818', act: 'closer', needs: '.st-closer' }, { name: 'f-games', link: '#do=game-strike', again: true },
  { name: 'f-passport', link: '?at=-4.021,30.574,246,6,0', act: 'passport', needs: '[role="dialog"], dialog[open]', over: '.st-seals', top: true }, { name: 'f-views', link: '?room=round', act: 'views', needs: '.st-frames button[aria-pressed="true"]' }, { name: 'f-photo', link: '?at=10.639,25.684,157.5,6,0', act: 'photo', needs: '.ui-photo__bar' },
]
