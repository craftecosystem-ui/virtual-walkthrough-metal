import { listUsers } from '@/server/handlers/users'

export const runtime = 'nodejs'

export const GET = listUsers
