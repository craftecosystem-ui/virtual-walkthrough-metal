import { listAccess, putAccess } from '@/server/handlers/users'

export const runtime = 'nodejs'

export const GET = listAccess
export const POST = putAccess
