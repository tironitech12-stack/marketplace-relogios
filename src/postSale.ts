import { savedToken } from './auth'

const base = import.meta.env.PROD ? '/api' : import.meta.env.VITE_API_BASE_URL || '/api'

export async function postSaleRequest<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { Authorization: `Bearer ${savedToken() || ''}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(' · ') : data.message || 'Não foi possível concluir a operação.')
  return data as T
}

export type ReturnRequest = { id: string; orderId: string; reason: 'WITHDRAWAL' | 'DEFECT' | 'OTHER'; details: string | null; status: string; adminNote: string | null; receivedAt: string | null; receivedNote: string | null; refundReference: string | null; refundAmountCents: number | null; requestedAt: string; order?: { buyer?: { name: string; email: string }; seller?: { storeName: string }; totalCents: number; items: { title: string }[]; paymentSession?: { asaasPaymentId: string | null } | null } }
export type SellerReview = { id: string; orderId: string; rating: number; comment: string | null; status: string; adminNote: string | null; createdAt: string; buyer?: { name: string }; seller?: { storeName: string } }
export const returnLabels: Record<string, string> = { REQUESTED: 'Aguardando análise', APPROVED: 'Devolução aprovada', REJECTED: 'Solicitação recusada', REFUNDED: 'Estorno confirmado' }
export const reasonLabels: Record<string, string> = { WITHDRAWAL: 'Arrependimento', DEFECT: 'Defeito', OTHER: 'Outro motivo' }
export const reviewLabels: Record<string, string> = { PENDING: 'Aguardando moderação', PUBLISHED: 'Publicada', REJECTED: 'Não publicada' }
