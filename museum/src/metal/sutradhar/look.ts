/** Colours, corners and letters of the panels as the curators want them. Nothing is added to a page when they set none. */
import { held, settingIn } from './lines'
import type { Row } from './reach'

const LETTERS = { georgia: 'Georgia, serif', plain: 'system-ui, sans-serif' } as const
/** The rules, or nothing. Strong contrast (html.a11y-contrast) goes before the colours. */
export function rules(rows: readonly Row[]): string {
  if (!rows.some((r) => r.key.startsWith('look.') || r.key === 'map.colours' || r.key === 'map.here')) return ''
  const accent = settingIn(rows, 'look', 'accent', {}), paper = settingIn(rows, 'look', 'paper', {}), ink = settingIn(rows, 'look', 'ink', {}), corners = settingIn(rows, 'look', 'corners', {}), headings = settingIn(rows, 'look', 'headings', {}), letters = settingIn(rows, 'look', 'letters', {}), floor = settingIn(rows, 'map', 'colours', {}), here = settingIn(rows, 'map', 'here', {})
  const colours = [
    ...(accent ? [`--accent: ${accent}`, `--lamp-2: color-mix(in srgb, ${accent} 82%, #000)`, `--pick: color-mix(in srgb, ${accent} 10%, transparent)`] : []),
    ...(paper ? [`--paper: ${paper}`, `--panel: color-mix(in srgb, ${paper} 90%, transparent)`, `--panel-solid: color-mix(in srgb, ${paper} 96%, transparent)`, `--solid: ${paper}`] : []),
    ...(ink ? [`--ink: ${ink}`, `--muted: color-mix(in srgb, ${ink} 74%, transparent)`] : []),
  ], shapes = [
    ...(corners !== 1 ? [`--radius: ${6 * corners}px`, `--radius-sm: ${4 * corners}px`] : []),
    ...(headings !== 'own' ? [`--font-display: ${LETTERS[headings]}`] : []),
    ...(letters !== 'own' ? [`--font-ui: ${LETTERS[letters]}`] : []),
  ]
  return [
    ...(colours.length ? [`html:not(.a11y-contrast) .st { ${colours.join('; ')} }`] : []), ...(shapes.length ? [`.st, .st dialog { ${shapes.join('; ')} }`] : []),
    ...(floor ? [`.st .mm-face { background: ${floor} } .st .mm-plate > img { mix-blend-mode: multiply }`] : []), ...(here ? [`.st .mm-me:not([data-away]) .mm-drop { fill: ${here} } .st .mm-fan { fill: ${here}; fill-opacity: .4 }`] : []),
  ].join('\n')
}
export function dressPanels() {
  if (typeof document === 'undefined') return
  const css = rules(held()), id = 'sutradhar-look', was = document.getElementById(id); if (!css) return was?.remove()
  const el = was ?? document.head.appendChild(Object.assign(document.createElement('style'), { id })); el.textContent = css
}
