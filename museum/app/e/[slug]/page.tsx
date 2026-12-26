import { permanentRedirect } from 'next/navigation'

export default async function LegacyExhibitionRedirect({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  permanentRedirect(`/gallery/${encodeURIComponent(slug)}`)
}
