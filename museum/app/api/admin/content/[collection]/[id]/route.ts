import { putContentItem, deleteContentItem } from '@/server/handlers/content'

export const runtime = 'nodejs'

export const PUT = putContentItem
export const DELETE = deleteContentItem
