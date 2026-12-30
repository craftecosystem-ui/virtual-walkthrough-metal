import fs from 'node:fs'
import type { NextConfig } from 'next'

/** Where rooms, skins and works lie, when they are not in public/: scripts/deploy/pieces.mjs writes it before the build. */
const store = fs.existsSync('assets.json') ? (JSON.parse(fs.readFileSync('assets.json', 'utf8')) as { files: string; works: string; near?: string }) : null
const HASHED = ':file.:hash([0-9a-f]{8}).:kind'

/**
 * Sutradhar, the museums' common office, under /sutradhar of this site when SUTRADHAR_URL names its deployment: https://<host> and
 * nothing behind it. Read when the site is built. Without it nothing here changes and /sutradhar does not exist.
 */
const office = process.env.SUTRADHAR_URL || null
if (office && !/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?$/.test(office)) throw new Error('SUTRADHAR_URL must be https://<host>, with nothing behind it.')

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // What the pages know of it: that it is there, not where (src/museum/office.ts).
  // NEXT_PUBLIC_STORE: where rooms, skins and works lie, for the page itself, which asks there first (src/metal/engine/direct.ts).
  ...(office || store ? { env: { ...(office ? { NEXT_PUBLIC_SUTRADHAR_HERE: '1' } : {}), ...(store ? { NEXT_PUBLIC_STORE: JSON.stringify(store) } : {}) } } : {}),
  devIndicators: false,
  agentRules: false,
  transpilePackages: ['three'],
  images: { unoptimized: true },
  experimental: {
    agentUpgrade: false,
    serverActions: { bodySizeLimit: '500mb' },
  },
  serverExternalPackages: ['pg'],
  async rewrites() {
    const origin = process.env.DEEPZOOM_ORIGIN
    // two rules: with one of `:path*` Vercel asks for /sutradhar/ where nothing follows, and Sutradhar sends that back to /sutradhar, for ever
    // the second home of what lies only in the store (src/metal/engine/direct.ts): the same files, through this site. Works of an older set too, for a page that was opened before a release
    const through = store ? [{ source: `/through/files/rooms/:room/${HASHED}`, destination: `${store.files}/rooms/:room/:file.:hash.:kind` }, { source: `/through/files/skins/${HASHED}`, destination: `${store.files}/skins/:file.:hash.:kind` }, { source: '/through/works/:set([0-9a-f]{12})/:name([\\w.-]+\\.glb)', destination: `${store.works.replace(/\/[^/]+$/, '')}/:set/:name` }] : []
    return { beforeFiles: office ? [{ source: '/sutradhar', destination: `${office}/sutradhar` }, { source: '/sutradhar/:path+', destination: `${office}/sutradhar/:path+` }] : [], afterFiles: through, fallback: origin ? [{ source: '/deepzoom/:path*', destination: `${origin}/deepzoom/:path*` }] : [] }
  },
  async redirects() {
    // only names that carry a hash: /rooms/index.json is the site's own, and says which of them are of this version
    return store ? [
      { source: `/rooms/:room/${HASHED}`, destination: `${store.files}/rooms/:room/:file.:hash.:kind`, permanent: false },
      { source: `/skins/${HASHED}`, destination: `${store.files}/skins/:file.:hash.:kind`, permanent: false },
      { source: '/pieces/:path*', destination: `${store.works}/:path*`, permanent: false },
    ] : []
  },
  async headers() {
    const security = [
      { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
      { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
      { key: 'Permissions-Policy', value: 'xr-spatial-tracking=(self), camera=(self), microphone=(self), geolocation=(self)' },
    ]
    // Sutradhar's own address may frame the gallery (and nothing else) when it is named at build time: src/museum/sutradhar/switches.ts
    const viewer = process.env.NEXT_PUBLIC_SUTRADHAR_ORIGIN ?? ''
    const framed = /^(https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?|http:\/\/localhost(:\d+)?)$/.test(viewer)
    const immutable = [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }]
    const forever = [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }]
    return [
      // Sutradhar sends its own, which are stricter: this site's must not take their place
      { source: office ? '/((?!sutradhar(?:/|$)).*)' : '/:path*', headers: security },
      { source: `/rooms/:room/${HASHED}`, headers: forever },
      { source: `/skins/${HASHED}`, headers: forever },
      { source: `/world/${HASHED}`, headers: forever },
      { source: `/world/lamp/${HASHED}`, headers: forever },
      { source: '/basis/:path*', headers: immutable },
      { source: '/world/:file.webp', headers: immutable },
      { source: '/world/:file.ktx2', headers: forever },
      { source: '/rooms/index.json', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
      // the way to the store leads to another folder with each new set of works; what lies there is kept for a year
      { source: '/pieces/:path*', headers: store ? [{ key: 'Cache-Control', value: 'public, max-age=300' }] : immutable },
      { source: '/games/:path*', headers: immutable },
      { source: '/making/:path*', headers: immutable },
      { source: '/admin/:path*', headers: [{ key: 'X-Frame-Options', value: 'DENY' }, { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" }] },
      // browsers that know frame-ancestors do not look at X-Frame-Options
      ...(framed ? [{ source: '/gallery/:path*', headers: [{ key: 'Content-Security-Policy', value: `frame-ancestors 'self' ${viewer}` }] }] : []),
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }, { key: 'Service-Worker-Allowed', value: '/' }] },
      { source: '/deepzoom/:path*', headers: immutable },
      { source: '/models/:path*', headers: immutable },
      { source: '/videos/:path*', headers: immutable },
      { source: '/artworks/:path*', headers: immutable },
    ]
  },
}

export default nextConfig
