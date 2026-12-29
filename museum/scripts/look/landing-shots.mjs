/**
 * Every picture the home page asks for: what is photographed and from where. home.mjs takes them, app/page.tsx shows them, and tests/unit/landing.test.ts holds the two together.
 * The bells, the storeys above and the Fire had their pictures before (public/brand/landing); `again` marks those of them that are taken anew only when they are asked for by name.
 */

/** `at`: x, z, the way one looks (compass), up or down, the floor. `lens`: the angle of view from top to bottom (views.json has it across: 84 there is 54 here). `room`: where the page is opened, so that this room is fetched first. `gong`: the storey where the gong stands.
 * `works`: the places on which every work must be there to see, `built`: the pieces that must be packed and open, or there is nothing to photograph yet. `more`: other places for the same card, as name-2, name-3, to choose from; they never go onto the page by themselves. `renew`: there is a picture, but an old one; a number: those with the same one go to one Mac together. `bells`: the small bells are seen from outside, and none may stand there as a plain shell. `clear`, `free`, `bare`: nobody near, and no ring before the bell or the moon (home.mjs). */
export const SHOTS = [
  // the first picture, wide and tall: the great bell from the first link of the chain
  { name: 'hero-gold', renew: 1, bells: true, room: 'link', at: [0, 150, 0, 8, 0], lens: 60, clear: 15, free: [[0.475, 0.13], [0.54, 0.13], [0.6, 0.26], [0.64, 0.4], [0.735, 0.49], [0.73, 0.55], [0.66, 0.64], [0.34, 0.64], [0.27, 0.55], [0.265, 0.49], [0.36, 0.4], [0.41, 0.24]], w: 1920, h: 1080 }, { name: 'hero-gold-tall', renew: 1, bells: true, room: 'link', at: [0, 150, 0, 12, 0], lens: 78, clear: 15, free: [[0.452, 0.286], [0.577, 0.286], [0.694, 0.374], [0.774, 0.472], [0.964, 0.536], [0.956, 0.579], [0.82, 0.645], [0.18, 0.645], [0.044, 0.579], [0.036, 0.536], [0.226, 0.472], [0.326, 0.361]], w: 900, h: 1400 },
  // rooms
  { name: 'outside', bells: true, room: 'chain', at: [1.3, 128, 330, 6, 0], lens: 62, clear: 12 },
  { name: 'hold', room: 'hold', at: [-0.014, -52.1, 359.22, -2, 0], lens: 54, built: ['hold-bridge', 'hold-engine'], more: [{ at: [0, -34, 0, -4, 0], lens: 64 }] },
  { name: 'lip', room: 'carillon', at: [57.5, -23, 332.3, -3, 15.4], lens: 54, built: ['lip'] },
  { name: 'round', room: 'round', at: [0, 17.6, 60, 4, 0], lens: 54 },
  { name: 'field', room: 'blade', at: [15.78, -4.53, 267.42, 1.59, 20.8], lens: 57 },
  { name: 'crown', room: 'crown', at: [0, 9.9, 0, 5.65, 64.82], lens: 49, gong: 'crown', hour: 'gold', clear: 4 },
  { name: 'house', room: 'house', at: [-7.114, 14.195, 296.47, -6.37, 8.6], lens: 44.5, hour: 'gold', clear: 4 },
  // the hammered pot in the middle of the bell, against the open side
  { name: 'copper', renew: 4, room: 'copper', at: [-13.38, 32.33, 202.5, -4, 0], lens: 46, hour: 'gold', clear: 4 },
  { name: 'brass', renew: 4, room: 'brass', at: [-33.421, -10.416, 336, 6, 0], lens: 55.4, hour: 'gold', clear: 4 },
  // from the door, by day, when the net throws its shadow over the floor
  { name: 'thread', room: 'thread', at: [-11.25, -27.16, 333, -3, 0], lens: 60, hour: 'day', clear: 4 },
  // near the trunk, which is hot at its foot and in its forks, with a red lamp at each side; or a step nearer
  { name: 'iron', renew: 4, room: 'iron', at: [11.58, -31.97, 42.5, 2, 0], lens: 60, hour: 'gold', clear: 4, more: [{ at: [12.2, -32.6, 42.5, 6, 0], lens: 56 }] },
  // the coil in the first bead, from the way in
  { name: 'body', renew: 4, room: 'body', at: [4.613, -17.709, 107.9, 0, 40.4], lens: 60, hour: 'gold', clear: 4 },
  { name: 'fire', room: 'fire', at: [12.002, -3.194, 150.5, 17.4, -9], lens: 37.4, hour: 'gold', clear: 4 },
  { name: 'voice', room: 'voice', at: [4.971, -17.924, 121.5, 3.52, 29.8], lens: 50.5, hour: 'gold', clear: 4 },
  // the plate with its first figure in the sand in front, the drapery behind it
  { name: 'bronze', room: 'bronze', at: [-27.16, 11.25, 247.5, -7, 0], lens: 60, hour: 'gold', clear: 4, more: [{ at: [-27.16, 11.25, 247.5, 0, 0], lens: 60 }] },
  { name: 'market', room: 'market', at: [3.88, -15.01, 116.45, 0.67, 15.4], lens: 53.7, hour: 'gold', clear: 4 },
  { name: 'silver', renew: 5, room: 'silver', at: [32.292, 14.051, 102, 4, 0], lens: 40.1, hour: 'gold', clear: 4 },
  // the beam on the hour dial, under the vault
  { name: 'sky', renew: 3, room: 'sky', at: [-12.14, 11.321, 335.6, 6, 46.4], lens: 60, hour: 'gold', clear: 4, more: [{ at: [-14.01, 10.653, 340, 5.5, 46.4], lens: 60 }] },
  // the coins from Witów with their large one, from straight before their stand
  { name: 'gold', room: 'gold', at: [17.391, 34.928, 82.51, -6.5, 0], lens: 18.3, hour: 'gold', clear: 4, more: [{ at: [17.391, 34.928, 82.51, -7.5, 0], lens: 23.2 }] },
  // back to the gong between the walls of lamps; or the flames in the oil, from the door in the north
  { name: 'lamp', room: 'lamp', at: [0, 20.2, 340, 3, 56], lens: 60, hour: 'gold', clear: 4, more: [{ at: [4.26, -16.35, 110.68, -12, 56], lens: 60 }] },
  { name: 'bidri', room: 'bidri', at: [34.426, -13.862, 228.89, -24, 0], lens: 65.8, hour: 'gold', clear: 4 },
  // places to look for, and the headset's view at the height of the eyes
  { name: 'f-india', room: 'cymbals', at: [3.2, 58, 270, 14, 0], lens: 60 },
  { name: 'f-gong', room: 'link', at: [4.2, 7.4, 346.2, 32.16, 40.4], lens: 58, gong: 'body', built: ['shaft-body', 'shaft-sky', 'shaft-lamp'] },
  { name: 'f-lip', room: 'carillon', at: [-57.5, 23, 338, -3, 15.4], lens: 54, built: ['lip'] },
  { name: 'f-coins', renew: 2, room: 'counter', at: [16.57, 3.5, 100.45, -15.38, 15.4], lens: 40, part: [0.2, 0.2, 0.56], more: [{ at: [7.442, -19.041, 21.4, -29, 15.4], lens: 40 }] }, { name: 'f-headset', renew: 5, room: 'copper', at: [-11.183, 36.301, 174, -3.6, 0], lens: 60 },
  // as one walks: the floor was clicked, and the ring runs out from there
  { name: 'f-walk', room: 'round', at: [-13.5, 10.5, 330, -4, 0], lens: 58, act: 'tap' },
  // the great gong on the wall of the Voice, from near
  { name: 'f-sound', room: 'blown', at: [15.02, 11.68, 98.2, 11, 29.8], lens: 58, more: [{ at: [-14.4, 11.08, 260.8, 12, 29.8], lens: 58 }] },
  // one of the good views of photo mode (src/metal/world/frames.ts): before the images
  { name: 'f-views', bells: true, room: 'chain', at: [-1.3, 96, 62, 3, 0], lens: 62, clear: 12 },
  // the large moon over the open leaves of the Crown, with the lamps on its floor; the bell from the arrival, turned so far to the left that the moon stands free. Taken once the night is open (HOURS_OPEN in src/metal/sky/sun.ts)
  { name: 'f-night', bells: true, room: 'link', at: [0, 150, 340, 14, 0], lens: 54, w: 1280, h: 720, hour: 'night', clear: 15, when: '2026-12-19T23:02:00Z', bare: [[0.36, 0.13], [0.5, 0.13], [0.5, 0.41], [0.36, 0.41]], free: [[0.66, 0.19], [0.75, 0.19], [0.82, 0.27], [0.86, 0.45], [0.95, 0.55], [0.52, 0.55], [0.57, 0.42]], built: ['outside'] },
  { name: 'f-bell', renew: 1, bells: true, room: 'chain', at: [0, 104, 0, 10, 0], lens: 64, hour: 'gold', clear: 15, free: [[0.42, 0], [0.33, 0.2], [0.27, 0.35], [0.1, 0.44], [0.24, 0.66], [0.76, 0.66], [0.9, 0.44], [0.73, 0.35], [0.67, 0.2], [0.58, 0]], built: ['outside'], again: true, more: [{ at: [0, 122, 0, 7, 0], lens: 62, free: null }] },
]
/** What one sees while doing something. The museum's buttons and cards are never in these pictures; `over`: only this thing of the page lies over the room, which is dimmed behind it, and the picture is cut round it, or, with a `part`, stays sharp and shows that part of the window (`top`: only its upper part). `part`: only this much of the window: from the left, from the top, how wide.
 * `needs`: what has to be there, or it is no picture of it. `spare`: another try for the card of the same name, beside a trial only. */
export const PANELS = [
  { name: 'f-film', renew: 3, bells: true, link: '?tour', act: 'film', part: [0.2, 0.18, 0.66] }, { name: 'f-guide', link: '#object=6862a3c6', needs: '.st-piece' }, { name: 'f-map', renew: 5, link: '?at=-11.183,36.301,174,-3.6,0', act: 'map', needs: '.st-map[data-style="dial"][data-view="dial"]', over: '.st-map .mm-full', again: true },
  { name: 'f-languages', renew: 3, link: '?at=-18.757,24.455,159,6,0', act: 'languages', needs: '.ui-lang [role="menu"]', over: '.ui-lang .ui-quality__menu', again: true },
  /* of the eight animals of the trail: the cranes */ { name: 'f-trail', link: '#object=46a7d32c', needs: '.st-piece', part: [0.1, 0.2, 0.54] },
  /* on the gong, looking at the lamps of the Round, with the microphone on */ { name: 'f-echo', link: '?room=round', at: [2, 5.5, 0, -5, 0], lens: 60, gong: 'mouth', hour: 'gold', act: 'echo', needs: '.gv[data-on]', over: '.gc', part: [0.2, 0.1, 0.8] },
  { name: 'f-aloft', renew: 3, bells: true, link: '?room=link', act: 'aloft', needs: '.st-aloft__bar' },
  { name: 'f-piece', link: '#object=55a10e60', needs: '.st-piece' }, { name: 'f-closer', link: '#object=81a15818', act: 'closer', needs: '.st-closer', keys: ['-', 'turn', 'turn', 'turn', 'turn'] } /* f-games is a picture of the game itself, taken by game.mjs: from here only the empty smithy behind it would come */,
  { name: 'f-passport', renew: 5, link: '?at=-4.021,30.574,246,6,0', act: 'passport', needs: '[role="dialog"], dialog[open]', over: '.st-seals', top: true }, { name: 'f-photo', link: '?at=10.639,25.684,157.5,6,0', act: 'photo', needs: '.ui-photo__bar' },
]
