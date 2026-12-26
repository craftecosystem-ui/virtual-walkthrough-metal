import { addFavorite, removeFavorite } from '@/server/handlers/favorites'

export const runtime = 'nodejs'

export const PUT = addFavorite
export const DELETE = removeFavorite
