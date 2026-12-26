import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import '@fontsource/marcellus/latin-400.css'
import '@fontsource/marcellus/latin-ext-400.css'
import '@fontsource/cormorant-garamond/300.css'
import '@fontsource/cormorant-garamond/400.css'
import '@fontsource/cormorant-garamond/500.css'
import '@fontsource/cormorant-garamond/600.css'
import '@fontsource/cormorant-garamond/400-italic.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '../src/styles.css'
import '../src/metal/ui/a11y.css'
import './stone.css'
import { ServiceWorkerRegistration } from '../src/museum/pwa/ServiceWorkerRegistration'
import { SITE } from '../src/site'
import { found } from './found'

export const generateMetadata = async (): Promise<Metadata> => ({
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  ...(await found({ title: SITE.name, description: SITE.description, siteName: SITE.name, page: { default: SITE.name, template: `%s · ${SITE.shortName}` } })),
  icons: { icon: '/favicon.svg', apple: '/brand/icon-512.png' },
})
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#15120f' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <ServiceWorkerRegistration />
      </body>
    </html>
  )
}
