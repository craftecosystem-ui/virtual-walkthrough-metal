import type { Currency } from './types'

export const PROVIDERS = [{ id: 'razorpay', label: 'Razorpay', line: 'UPI, Indian cards and net banking' }, { id: 'stripe', label: 'Stripe', line: 'Cards from anywhere' }, { id: 'paypal', label: 'PayPal', line: 'A PayPal account or a card' }] as const
export type Provider = (typeof PROVIDERS)[number]['id']
export const ORDER_STATES = ['open', 'paid', 'refunded', 'cancelled'] as const
export type OrderState = (typeof ORDER_STATES)[number]
export interface Line { id?: string; title: string; qty: number; minor: number }
export interface PublicOrder { ref: string; state: OrderState; currency: Currency; amount: number; lines: Line[]; providers: Provider[]; test: boolean; paidAt: string | null }
export interface StudioOrder extends PublicOrder { id: string; token: string; look: string; createdAt: string; attempts: { provider: Provider; ref: string; payment: string | null; state: string; test: boolean; refunded: number; at: string }[] }
export const LINES = { max: 20, title: 120, minor: 1e11 } as const
export const total = (l: Line[]) => l.reduce((n, x) => n + x.qty * x.minor, 0)
