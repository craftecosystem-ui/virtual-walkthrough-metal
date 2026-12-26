import { deleteError, getError, patchError } from '@/server/handlers/errors'

export const runtime = 'nodejs'

export const GET = getError
export const PATCH = patchError
export const DELETE = deleteError
