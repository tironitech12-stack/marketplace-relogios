import type { Strap, Watch } from './data'

const apiBase = (import.meta.env.PROD ? '/api' : import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')

export type Listing = {
  id: string
  kind: 'WATCH' | 'STRAP'
  slug: string
  title: string
  brand: string
  description: string
  priceCents: number
  shippingCents: number
  stock: number
  condition: 'NEW' | 'USED'
  verifiedOriginal: boolean
  watch: null | { category: string; movement: string; caseMaterial: string; strap: string; dial: string; diameterMm: number; glass: string; waterResistance: string; highlights: string[] }
  strap: null | { material: string; widthMm: number; color: string; finish: string }
  photos: { url: string | null; position: number }[]
  seller: { id: string; storeName: string; document: string; phone: string | null; address: { city: string; state: string } | null }
}

type ListingPage = { items: Listing[]; total: number; page: number; pageSize: number }

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${apiBase}${path}`, { signal })
  if (!response.ok) throw new Error(response.status === 404 ? 'Anúncio não encontrado.' : `Não foi possível carregar o catálogo (${response.status}).`)
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('A API do catálogo não está configurada neste ambiente.')
  return response.json() as Promise<T>
}

export async function getListings(kind: Listing['kind'], signal?: AbortSignal): Promise<Listing[]> {
  const items: Listing[] = []
  let page = 1
  while (true) {
    const result = await getJson<ListingPage>(`/listings?kind=${kind}&page=${page}&pageSize=50`, signal)
    items.push(...result.items)
    if (items.length >= result.total || result.items.length === 0) return items
    page++
  }
}

export const getListing = (slug: string, signal?: AbortSignal) => getJson<Listing>(`/listings/${encodeURIComponent(slug)}`, signal)

const photoUrls = (listing: Listing) => listing.photos.filter(photo => !!photo.url).sort((a, b) => a.position - b.position).map(photo => photo.url!)

export function toWatch(listing: Listing): Watch {
  const spec = listing.watch
  return {
    id: listing.id, slug: listing.slug, name: listing.title, brand: listing.brand, collection: listing.seller.storeName, sellerId: listing.seller.id,
    category: spec?.category || 'Outros', price: listing.priceCents / 100,
    tone: 'black', accent: '#bdb09a', description: listing.description,
    photos: photoUrls(listing), stock: listing.stock, condition: listing.condition,
    shipping: listing.shippingCents / 100, verifiedOriginal: listing.verifiedOriginal,
    details: spec ? { story: listing.description, movement: spec.movement, caseMaterial: spec.caseMaterial,
      strap: spec.strap, dial: spec.dial, diameter: `${spec.diameterMm} mm`, glass: spec.glass,
      waterResistance: spec.waterResistance, highlights: spec.highlights } : undefined,
  }
}

export function toStrap(listing: Listing): Strap {
  const spec = listing.strap
  return {
    id: listing.id, slug: listing.slug, name: listing.title, collection: listing.seller.storeName,
    material: spec?.material || 'Outro', price: listing.priceCents / 100, tone: 'cognac',
    color: spec?.color || '', widths: spec ? [spec.widthMm] : [], description: listing.description,
    finish: spec?.finish || '', photos: photoUrls(listing), stock: listing.stock,
    condition: listing.condition, shipping: listing.shippingCents / 100,
  }
}
