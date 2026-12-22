import { useEffect, useState } from 'react'
import { savedToken } from './auth'

type FinanceOrder = {
  orderId: string; storeName: string; totalCents: number; commissionCents: number; sellerNetCents: number;
  payoutReleaseAt: string | null; payoutState: string; returnStatus: string | null;
  payout: { amountCents: number; transferReference: string; recordedAt: string } | null;
}
type Reconciliation = FinanceOrder & { asaasStatus: string | null; paymentReceived: boolean; eligible: boolean }
const money = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const labels: Record<string, string> = {
  RECORDED: 'Repasse registrado', PAYOUT_EXCEPTION: 'Revisar repasse', BLOCKED_RETURN: 'Devolução em análise',
  AWAITING_DELIVERY: 'Aguardando entrega', ON_HOLD: 'Prazo de segurança',
  PAYMENT_REVIEW: 'Pagamento em revisão', READY_FOR_RECONCILIATION: 'Conferir no Asaas',
}
async function request<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const response = await fetch(`/api${path}`, { method, headers: { Authorization: `Bearer ${savedToken() || ''}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
  const data = await response.json()
  if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(' · ') : data.message || 'Operação não concluída.')
  return data as T
}

export default function AdminFinance({ refreshVersion }: { refreshVersion: number }) {
  const [orders, setOrders] = useState<FinanceOrder[]>([])
  const [checked, setChecked] = useState<Record<string, Reconciliation>>({})
  const [reference, setReference] = useState<Record<string, string>>({})
  const [confirmed, setConfirmed] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  useEffect(() => {
    let active = true
    request<FinanceOrder[]>('/admin/finance').then(rows => { if (active) setOrders(rows) }).catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Falha ao carregar financeiro.') })
    return () => { active = false }
  }, [refreshVersion])
  async function reconcile(id: string) {
    setBusy(id); setError(''); setNotice('')
    try { const result = await request<Reconciliation>(`/admin/finance/orders/${id}/reconcile`); setChecked(current => ({ ...current, [id]: result })) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Falha na conferência.') }
    finally { setBusy(null) }
  }
  async function record(id: string) {
    if (!confirmed[id] || !checked[id]?.eligible) return
    setBusy(id); setError(''); setNotice('')
    try {
      await request(`/admin/finance/orders/${id}/payout`, 'POST', { transferReference: reference[id]?.trim() })
      setOrders(await request<FinanceOrder[]>('/admin/finance'))
      setChecked(current => { const next = { ...current }; delete next[id]; return next })
      setNotice('Repasse manual registrado com referência e valor auditável.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível registrar o repasse.') }
    finally { setBusy(null) }
  }
  const recorded = orders.filter(order => order.payout)
  const ready = orders.filter(order => order.payoutState === 'READY_FOR_RECONCILIATION')
  return <div className="ac-list">
    <section className="ac-card"><h2>Conciliação e repasses</h2><p>O sistema confere cada cobrança no Asaas antes do registro. A transferência ao vendedor é feita fora da DialHarbor; este painel guarda a referência depois que ela ocorrer.</p><div className="ac-detail"><div><small>Prontos para conferir</small><strong>{ready.length}</strong></div><div><small>Repasses registrados</small><strong>{recorded.length}</strong></div><div><small>Total registrado</small><strong>{money(recorded.reduce((sum, order) => sum + (order.payout?.amountCents || 0), 0))}</strong></div></div></section>
    {error && <div className="ac-alert error" role="alert">{error}</div>}{notice && <div className="ac-alert" role="status">{notice}</div>}
    {orders.map(order => <article className="ac-card" key={order.orderId}><div className="ac-rowhead"><div><small>PEDIDO {order.orderId.slice(0, 8)} · {order.storeName}</small><h2>{money(order.sellerNetCents)} ao vendedor</h2></div><span className="ac-status">{labels[order.payoutState] || order.payoutState}</span></div><div className="ac-detail"><div><small>Venda</small>{money(order.totalCents)}</div><div><small>Comissão bruta</small>{money(order.commissionCents)}</div><div><small>Liberação</small>{order.payoutReleaseAt ? new Date(order.payoutReleaseAt).toLocaleDateString('pt-BR') : 'Após entrega'}</div></div>
      {order.payout ? <p>Transferência {order.payout.transferReference} · registrada em {new Date(order.payout.recordedAt).toLocaleString('pt-BR')}</p> : <>
        {order.payoutState === 'READY_FOR_RECONCILIATION' && <div className="ac-actions"><button disabled={busy === order.orderId} onClick={() => void reconcile(order.orderId)}>Conferir cobrança no Asaas</button></div>}
        {checked[order.orderId] && <p role="status">Asaas: {checked[order.orderId].asaasStatus || 'sem status'} · {checked[order.orderId].eligible ? 'valor disponível para repasse' : 'repasse bloqueado'}</p>}
        {checked[order.orderId]?.eligible && <div className="ac-actions" style={{ alignItems: 'center', flexWrap: 'wrap' }}><input aria-label={`Referência da transferência do pedido ${order.orderId.slice(0, 8)}`} placeholder="Referência da transferência efetuada" minLength={8} maxLength={120} value={reference[order.orderId] || ''} onChange={event => setReference(current => ({ ...current, [order.orderId]: event.target.value }))}/><label><input type="checkbox" checked={!!confirmed[order.orderId]} onChange={event => setConfirmed(current => ({ ...current, [order.orderId]: event.target.checked }))}/> Confirmo que já transferi ao vendedor fora do sistema</label><button disabled={busy === order.orderId || !confirmed[order.orderId] || (reference[order.orderId]?.trim().length || 0) < 8} onClick={() => void record(order.orderId)}>Registrar repasse</button></div>}
      </>}
    </article>)}
    {orders.length === 0 && <section className="ac-card"><p>Nenhum pedido pago para conciliação.</p></section>}
  </div>
}
