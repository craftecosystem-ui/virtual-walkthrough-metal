import { adminPatchExhibition, adminDeleteExhibition } from '@/server/handlers/exhibitions'

export const runtime = 'nodejs'

export const PATCH = adminPatchExhibition
export const DELETE = adminDeleteExhibition
