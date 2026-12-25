import { createServer } from "node:http"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { tmpdir } from "node:os"
import { dirname, extname, join, normalize } from "node:path"
import { fileURLToPath } from "node:url"

const here = dirname(fileURLToPath(import.meta.url)), web = join(here, "../../../../web"), out = join(here, "../renders")
const puppeteer = createRequire(join(here, "../../../../virtual-walkthrough-metal/package.json"))("puppeteer-core")
const kinds = { ".html": "text/html", ".json": "application/json", ".png": "image/png", ".glsl": "text/plain" }
const server = createServer((q, a) => {
  const u = normalize(decodeURIComponent(new URL(q.url, "http://x").pathname)).replace(/^[\\/]+/, "")
  const f = u.startsWith("skins") ? join(web, u) : join(here, u)
  try { const b = readFileSync(f); a.writeHead(200, { "content-type": kinds[extname(f)] ?? "text/plain" }).end(b) } catch { a.writeHead(404).end() }
}).listen(0, "127.0.0.1")
await new Promise(r => server.once("listening", r))
const profile = mkdtempSync(join(tmpdir(), "thick-"))
const browser = await (puppeteer.default ?? puppeteer).launch({ executablePath: process.env.CHROME, headless: true, userDataDir: profile, args: ["--use-angle=d3d11", "--disable-background-networking", "--no-first-run", ...process.argv.slice(3)] })
const lines = []
const say = t => { console.log(t); lines.push(t) }
try {
  const page = await browser.newPage()
  page.on("pageerror", e => say("PAGE " + e.message)); page.on("console", m => m.type() === "error" && say("CONSOLE " + m.text()))
  await page.goto(`http://127.0.0.1:${server.address().port}/thick-test.html`)
  await page.waitForFunction("window.ready", { timeout: 20000 })
  say(await page.evaluate("chip"))
  for (const name of (process.argv[2] ?? "screen-blued-lamp-close").split(",")) {
    say(name + " " + (await page.evaluate(d => use(d), "skins/" + name)).join(" x "))
    const views = { near: [[-.9, .15, .8], [.05, 0, 0]], side: [[-2.2, .1, .75], [0, 0, 0]], room: [[-3.2, 0, 4.2], [0, 0, 0]] }
    for (const [v, [eye, at]] of Object.entries(views)) for (const k of [0, 1]) {
      const d = await page.evaluate((...a) => picture(...a), k, eye, at, [2.9, 2.4], 1200, 800)
      writeFileSync(join(out, `thick-${name}-${v}-${k ? "deep" : "flat"}.png`), Buffer.from(d.split(",")[1], "base64"))
    }
    for (const [v, [eye, at]] of Object.entries(views)) {
      const t = []
      for (const k of [0, 1]) t.push(await page.evaluate((...a) => time(...a), k, eye, at, v === "room" ? [12, 9] : [2.9, 2.4], 1920, 1080))
      say(`${v}: flat ${t[0]?.toFixed(2)} ms, thick ${t[1]?.toFixed(2)} ms at 1920 x 1080`)
    }
  }
} finally {
  await browser.close(); server.close(); rmSync(profile, { recursive: true, force: true })
  writeFileSync(join(out, "thick-test.txt"), lines.join("\n") + "\n")
}
