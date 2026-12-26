import { getRetention, putRetention } from '@/server/handlers/curatorAnalytics'

export const runtime = 'nodejs'

export const GET = getRetention
export const PUT = putRetention
