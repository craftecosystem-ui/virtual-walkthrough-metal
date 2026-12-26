import { listOrders, makeOrder } from '@/server/handlers/orders'

export const runtime = 'nodejs'

export const GET = listOrders
export const POST = makeOrder
