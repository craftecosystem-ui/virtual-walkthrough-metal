import { deleteEnquiry, patchEnquiry } from '@/server/handlers/market'

export const runtime = 'nodejs'

export const PATCH = patchEnquiry
export const DELETE = deleteEnquiry
