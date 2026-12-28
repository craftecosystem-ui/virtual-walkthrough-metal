import { market } from './said/en'
import type { Currency } from './types'

const way = <T extends 'razorpay' | 'stripe' | 'paypal'>(id: T, label: string) => ({ id, label, key: `pay.${id}` as const, line: market[`pay.${id}`] })

export const PROVIDERS = [way('razorpay', 'Razorpay'), way('stripe', 'Stripe'), way('paypal', 'PayPal')] as const
export type Provider = (typeof PROVIDERS)[number]['id']
export const ORDER_STATES = ['open', 'paid', 'refunded', 'cancelled'] as const
export type OrderState = (typeof ORDER_STATES)[number]
export interface Line { id?: string; title: string; qty: number; minor: number }
export interface PublicOrder { ref: string; state: OrderState; currency: Currency; amount: number; lines: Line[]; providers: Provider[]; test: boolean; paidAt: string | null }
export interface StudioOrder extends PublicOrder { id: string; token: string; look: string; createdAt: string; attempts: { provider: Provider; ref: string; payment: string | null; state: string; test: boolean; refunded: number; at: string }[] }
export const LINES = { max: 20, title: 120, minor: 1e11 } as const
export const total = (l: Line[]) => l.reduce((n, x) => n + x.qty * x.minor, 0)
