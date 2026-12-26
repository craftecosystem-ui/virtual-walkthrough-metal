import { adminListExhibitions, adminCreateExhibition } from '@/server/handlers/exhibitions'

export const runtime = 'nodejs'

export const GET = adminListExhibitions
export const POST = adminCreateExhibition
