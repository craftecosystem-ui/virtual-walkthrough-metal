import { listFavorites } from '@/server/handlers/favorites'

export const runtime = 'nodejs'

export const GET = listFavorites
