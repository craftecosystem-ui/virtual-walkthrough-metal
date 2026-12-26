import { adminPutArtisan, adminDeleteArtisan } from '@/server/handlers/artisans'

export const runtime = 'nodejs'

export const PUT = adminPutArtisan
export const DELETE = adminDeleteArtisan
