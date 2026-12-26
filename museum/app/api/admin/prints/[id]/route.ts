import { adminDeletePrint, adminPatchPrint } from '@/server/handlers/prints'

export const runtime = 'nodejs'

export const PATCH = adminPatchPrint
export const DELETE = adminDeletePrint
