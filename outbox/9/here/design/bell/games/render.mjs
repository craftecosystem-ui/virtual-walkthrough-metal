const METAL_ = process.env.METAL ??= decodeURIComponent(new URL('../../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, '')
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
const M = `${METAL_}/virtual-walkthrough-metal`, G = `${METAL_}/design/bell/games`, { build } = createRequire(`${M}/package.json`)('esbuild')
mkdirSync(`${G}/looks`, { recursive: true })
await build({ stdin: { resolveDir: `${G}/src/metal/games`, loader: 'tsx', contents: `import { renderToStaticMarkup as r } from 'react-dom/server'; import Tune from './tune/Tune'; import Steel from './steel/Steel'; export const html = { tune: r(<Tune onDone={() => {}} />), steel: r(<Steel onDone={() => {}} />) }` },
  bundle: true, format: 'cjs', platform: 'node', jsx: 'automatic', outfile: `${G}/looks/render.cjs`, nodePaths: [`${M}/node_modules`], loader: { '.css': 'empty' }, logLevel: 'error', define: { 'process.env.NODE_ENV': '"development"' },
  plugins: [{ name: 'museum', setup(b) { b.onResolve({ filter: /^\.\.\/\.\.\/(i18n|ui|engine|world)/ }, (a) => a.importer.includes('/bell/games/') || a.importer.includes('\\bell\\games\\') ? b.resolve(`./${a.path.replace(/^\.\.\/\.\.\//, '')}`, { resolveDir: `${M}/src/metal`, kind: a.kind }) : undefined) } }] })
const { html } = createRequire(import.meta.url)(`${G}/looks/render.cjs`)
for (const [k, h] of Object.entries(html)) { writeFileSync(`${G}/looks/${k}.html`, h); console.log(k, h.length, h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 1500), '\n') }
