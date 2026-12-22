import { useEffect, useState } from 'react'
import { savedToken } from './auth'

type FinanceOrder = { orderId: string; storeName: string; totalCents: number; commissionCents: number; sellerNetCents: number; payoutReleaseAt: string | null; payoutState: string; payout: { amountCents: number; transferReference: string; recordedAt: string } | null }
const money = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const labels: Record<string, string> = { RECORDED: 'Repasse registrado', PAYOUT_EXCEPTION: 'Repasse em revisão', BLOCKED_RETURN: 'Devolução em análise', AWAITING_DELIVERY: 'Aguardando entrega', ON_HOLD: 'Prazo de segurança', PAYMENT_REVIEW: 'Pagamento em revisão', READY_FOR_RECONCILIATION: 'Aguardando conferência do marketplace' }

export default function SellerFinance() {
  const [orders, setOrders] = useState<FinanceOrder[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/seller/finance', { headers: { Authorization: `Bearer ${savedToken() || ''}` }, signal: controller.signal })
      .then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.message || 'Falha ao consultar repasses.'); return data as FinanceOrder[] })
      .then(setOrders).catch(cause => { if (cause.name !== 'AbortError') setError(cause instanceof Error ? cause.message : 'Falha ao carregar financeiro.') })
      .finally(() => setLoading(false))
    return () => controller.abort()
  }, [])
  if (loading) return <p role="status">Carregando repasses...</p>
  if (error) return <p className="so-error" role="alert">{error}</p>
  const paid = orders.filter(order => order.payout)
  return <><div className="so-metrics"><div><span>Valor líquido dos pedidos</span><strong>{money(orders.reduce((sum, order) => sum + order.sellerNetCents, 0))}</strong><small>Inclui pedidos ainda em entrega e análise</small></div><div><span>Repasses registrados</span><strong>{money(paid.reduce((sum, order) => sum + (order.payout?.amountCents || 0), 0))}</strong><small>{paid.length} pedidos</small></div></div><p>O marketplace confere o recebimento no Asaas e registra o repasse após transferir o valor. Cada pedido tem seu próprio prazo e status.</p><div className="so-list">{orders.map(order => <article key={order.orderId}><header><div><small>PEDIDO {order.orderId.slice(0, 8)}</small><h3>{money(order.sellerNetCents)} líquido</h3></div><span>{labels[order.payoutState] || order.payoutState}</span></header><p>Venda {money(order.totalCents)} · Comissão {money(order.commissionCents)}</p><p>{order.payout ? `Transferência ${order.payout.transferReference} registrada em ${new Date(order.payout.recordedAt).toLocaleDateString('pt-BR')}` : order.payoutReleaseAt ? `Prazo mínimo: ${new Date(order.payoutReleaseAt).toLocaleDateString('pt-BR')}` : 'O prazo começa após a confirmação da entrega.'}</p></article>)}{orders.length === 0 && <p>Nenhuma venda paga ainda.</p>}</div></>
}
