import type { Currency, Enquiry, EnquiryState, Listing } from '../../../../metal/market/types'
import type { Line, Provider, StudioOrder } from '../../../../metal/market/pay'
import { request } from '../../../api'

export interface Row { listing: Listing; live: boolean; changed: boolean; archived: boolean; updatedAt: string; updatedBy: string | null; refused: string | null; problems: { field: string; message: string }[] }
export interface Market { listings: Row[]; pieces: { id: string; title: string; text: string; shown: boolean }[]; makers: { id: string; name: string; placeholder: boolean }[]; newEnquiries: number }
export interface Orders { orders: StudioOrder[]; ways: { id: Provider; ready: boolean; test: boolean; currencies: Currency[] }[] }
export type Action = 'publish' | 'unpublish' | 'archive' | 'unarchive'
export interface Version { rev: number; op: string; listing: Listing; by: string | null; at: string }
const base = '/api/admin/market', one = (id: string) => `${base}/listings/${encodeURIComponent(id)}`, stamp = (s: string) => ({ 'x-expected-updated-at': s })
export const marketApi = {
  read: () => request<Market>('GET', base),
  save: (l: Listing, expected: string) => request<Row>('PUT', one(l.id), l, stamp(expected)),
  act: (id: string, action: Action, expected: string) => request<Row>('POST', `${one(id)}/state`, { action }, stamp(expected)),
  history: (id: string) => request<{ revisions: Version[] }>('GET', `${one(id)}/history`),
  order: (ids: string[]) => request<{ ok: true }>('PUT', `${base}/order`, { ids }),
  enquiries: () => request<{ enquiries: Enquiry[] }>('GET', `${base}/enquiries`),
  patch: (e: Enquiry, p: { state?: EnquiryState; note?: string }) => request<Enquiry>('PATCH', `${base}/enquiries/${e.id}`, p, stamp(e.updatedAt)),
  remove: (id: string) => request<{ ok: true }>('DELETE', `${base}/enquiries/${id}`),
  orders: (enquiry: string) => request<Orders>('GET', `${base}/orders?enquiry=${encodeURIComponent(enquiry)}`),
  bill: (b: { enquiry: string; currency: Currency; lines: Line[] }) => request<StudioOrder>('POST', `${base}/orders`, b),
  cancel: (id: string) => request<StudioOrder>('POST', `${base}/orders/${id}/cancel`, {}),
  exportUrl: (state: EnquiryState | '') => `${base}/enquiries/export${state ? `?state=${state}` : ''}`,
}
