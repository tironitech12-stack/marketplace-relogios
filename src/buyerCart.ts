import { savedToken } from './auth'

export type Cart = { groups: { seller: { storeName: string }; items: { listingId: string; slug: string; title: string; brand: string; priceCents: number; shippingCents: number; quantity: number; available: boolean; photos: { url?: string }[] }[]; subtotalCents: number; shippingCents: number; totalCents: number }[]; totalCents: number }
const base = import.meta.env.PROD ? '/api' : import.meta.env.VITE_API_BASE_URL || '/api'

export async function cartRequest(path = '/cart', method = 'GET', body?: object): Promise<Cart> {
  const response = await fetch(`${base}${path}`, { method, headers: { Authorization: `Bearer ${savedToken() || ''}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
  const data = await response.json()
  if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(' · ') : data.message || 'Não foi possível atualizar a sacola.')
  return data as Cart
}
