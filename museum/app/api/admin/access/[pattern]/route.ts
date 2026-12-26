import { patchAccess, deleteAccess } from '@/server/handlers/users'

export const runtime = 'nodejs'

export const PATCH = patchAccess
export const DELETE = deleteAccess
