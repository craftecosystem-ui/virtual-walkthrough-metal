import type { MetadataRoute } from 'next'
import { SITE } from '../src/site'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE.name, short_name: SITE.shortName, description: SITE.description, start_url: '/', scope: '/', display: 'fullscreen', orientation: 'any', theme_color: '#0d0f14', background_color: '#0d0f14',
    icons: [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }, { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
  }
}
