import { useEffect, useState } from 'react'
import { savedToken } from './auth'

type Destination = { id: string; sellerId: string; version: number; kind: 'PIX' | 'BANK'; holderName: string; holderDocument: string; pixKeyType: string | null; pixKey: string | null; bankCode: string | null; agency: string | null; account: string | null; accountDigit: string | null; accountType: string | null; status: string; reviewNote: string | null; seller?: { storeName: string; document: string; status: string } }
type FinanceOrder = { orderId: string; storeName: string; totalCents: number; commissionCents: number; sellerNetCents: number; payoutReleaseAt: string | null; payoutState: string; destination: Destination | null; payout: { amountCents: number; transferReference: string; recordedAt: string; receiptUrl: string | null; destinationSnapshot: { holderName?: string; holderDocument?: string } | null } | null }
type Reconciliation = FinanceOrder & { asaasStatus: string | null; paymentReceived: boolean; eligible: boolean }
type StatementRow = { orderId: string; storeName: string; receivedCents: number; feeCents: number; payoutCents: number; resultCents: number; issue: string | null }
type StatementReport = { checkedAt: string; from: string | null; summary: { receivedCents: number; feeCents: number; payoutCents: number; resultCents: number; complete: boolean }; orders: StatementRow[] }
const money = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const labels: Record<string, string> = { RECORDED: 'Repasse registrado', PAYOUT_EXCEPTION: 'Revisar repasse', BLOCKED_RETURN: 'Devolução em análise', BLOCKED_DELIVERY_ISSUE: 'Ocorrência de entrega aberta', AWAITING_DELIVERY: 'Aguardando entrega', ON_HOLD: 'Prazo de segurança', PAYMENT_REVIEW: 'Pagamento em revisão', DESTINATION_REVIEW: 'Destino de recebimento pendente', READY_FOR_RECONCILIATION: 'Conferir no Asaas' }
const destinationLabel = (item: Destination) => item.kind === 'PIX' ? `Pix ${item.pixKeyType}: ${item.pixKey}` : `Banco ${item.bankCode} · agência ${item.agency} · conta ${item.account}-${item.accountDigit} · ${item.accountType === 'SAVINGS' ? 'poupança' : 'corrente'}`

async function request<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const response = await fetch(`/api${path}`, { method, headers: { Authorization: `Bearer ${savedToken() || ''}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
  const data = await response.json()
  if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(' · ') : data.message || 'Operação não concluída.')
  return data as T
}

export default function AdminFinance({ refreshVersion }: { refreshVersion: number }) {
  const [orders, setOrders] = useState<FinanceOrder[]>([])
  const [destinations, setDestinations] = useState<Destination[]>([])
  const [checked, setChecked] = useState<Record<string, Reconciliation>>({})
  const [reference, setReference] = useState<Record<string, string>>({})
  const [receiptUrl, setReceiptUrl] = useState<Record<string, string>>({})
  const [confirmed, setConfirmed] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [statement, setStatement] = useState<StatementReport | null>(null)
  const [statementError, setStatementError] = useState('')
  const [statementBusy, setStatementBusy] = useState(false)
  async function loadStatement() {
    setStatementBusy(true); setStatementError('')
    try { setStatement(await request<StatementReport>('/admin/finance/statement')) }
    catch (cause) { setStatement(null); setStatementError(cause instanceof Error ? cause.message : 'Falha ao consultar o extrato.') }
    finally { setStatementBusy(false) }
  }
  useEffect(() => {
    let active = true
    Promise.all([request<FinanceOrder[]>('/admin/finance'), request<Destination[]>('/admin/finance/destinations')])
      .then(([rows, entries]) => { if (active) { setOrders(rows); setDestinations(entries) } })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Falha ao carregar financeiro.') })
    return () => { active = false }
  }, [refreshVersion])
  async function review(item: Destination, approved: boolean) {
    const note = approved ? '' : window.prompt('Informe o motivo da rejeição:')
    if (!approved && !note?.trim()) return
    setBusy(item.id); setError(''); setNotice('')
    try {
      await request(`/admin/finance/destinations/${item.id}/${approved ? 'verify' : 'reject'}`, 'POST', { expectedVersion: item.version, note: note || undefined })
      const [rows, entries] = await Promise.all([request<FinanceOrder[]>('/admin/finance'), request<Destination[]>('/admin/finance/destinations')])
      setOrders(rows); setDestinations(entries); setChecked({}); setNotice(approved ? 'Destino de recebimento conferido.' : 'Destino rejeitado. O vendedor pode corrigir os dados.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível revisar o destino.') }
    finally { setBusy(null) }
  }
  async function reconcile(id: string) {
    setBusy(id); setError(''); setNotice('')
    try { const result = await request<Reconciliation>(`/admin/finance/orders/${id}/reconcile`); setChecked(current => ({ ...current, [id]: result })) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Falha na conferência.') }
    finally { setBusy(null) }
  }
  async function record(id: string) {
    const result = checked[id]
    if (!confirmed[id] || !result?.eligible || !result.destination) return
    setBusy(id); setError(''); setNotice('')
    try {
      await request(`/admin/finance/orders/${id}/payout`, 'POST', { destinationVersion: result.destination.version, transferReference: reference[id]?.trim(), receiptUrl: receiptUrl[id]?.trim() || undefined })
      setOrders(await request<FinanceOrder[]>('/admin/finance'))
      setChecked(current => { const next = { ...current }; delete next[id]; return next })
      setNotice('Repasse manual registrado com o destino e a referência da transferência.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível registrar o repasse.') }
    finally { setBusy(null) }
  }
  const recorded = orders.filter(order => order.payout)
  const ready = orders.filter(order => order.payoutState === 'READY_FOR_RECONCILIATION')
  return <div className="ac-list">
    <section className="ac-card"><h2>Conciliação e repasses</h2><p>Confira o destino do vendedor, consulte a cobrança no Asaas e transfira o valor fora da DialHarbor. Registre a referência somente após concluir a transferência.</p><div className="ac-detail"><div><small>Prontos para conferir</small><strong>{ready.length}</strong></div><div><small>Destinos pendentes</small><strong>{destinations.filter(item => item.status === 'PENDING').length}</strong></div><div><small>Repasses registrados</small><strong>{recorded.length}</strong></div><div><small>Total registrado</small><strong>{money(recorded.reduce((sum, order) => sum + (order.payout?.amountCents || 0), 0))}</strong></div></div></section>
    <section className="ac-card"><div className="ac-rowhead"><div><h2>Extrato por pedido</h2><p>Recebimentos e tarifas identificados pelo ID da cobrança no Asaas. Repasses são os registros manuais feitos pela equipe.</p></div><div className="ac-actions" style={{ border: 0, margin: 0, padding: 0 }}><button disabled={statementBusy} onClick={() => void loadStatement()}>{statementBusy ? 'Consultando...' : statement ? 'Atualizar extrato' : 'Consultar extrato'}</button></div></div>
      {statementError && <div className="ac-alert error" role="alert">{statementError}</div>}
      {statement && <><p>Consulta em {new Date(statement.checkedAt).toLocaleString('pt-BR')}{statement.from ? ` · lançamentos desde ${new Date(`${statement.from}T12:00:00`).toLocaleDateString('pt-BR')}` : ''}. Resultado líquido = recebido − tarifas da cobrança − repasses registrados. Não inclui impostos, custos operacionais nem tarifas de transferências manuais.</p>
        {!statement.summary.complete && <div className="ac-alert error" role="status">Há pedidos sem recebimento localizado ou com lançamentos que exigem revisão. O resultado abaixo é parcial.</div>}
        <div className="ac-detail"><div><small>Valor recebido</small><strong>{money(statement.summary.receivedCents)}</strong></div><div><small>Tarifas Asaas</small><strong>{money(statement.summary.feeCents)}</strong></div><div><small>Valor repassado</small><strong>{money(statement.summary.payoutCents)}</strong></div><div><small>Resultado líquido{statement.summary.complete ? '' : ' parcial'}</small><strong>{money(statement.summary.resultCents)}</strong></div></div>
        <div className="ac-scroll"><table><thead><tr><th>Pedido / loja</th><th>Recebido</th><th>Tarifas</th><th>Repassado</th><th>Resultado</th><th>Conciliação</th></tr></thead><tbody>{statement.orders.map(row => <tr key={row.orderId}><td>{row.orderId.slice(0, 8)} · {row.storeName}</td><td>{money(row.receivedCents)}</td><td>{money(row.feeCents)}</td><td>{money(row.payoutCents)}</td><td>{money(row.resultCents)}</td><td>{row.issue || 'Conferido'}</td></tr>)}</tbody></table></div>
        {statement.orders.length === 0 && <p>Nenhum pedido pago para conciliar.</p>}
      </>}
    </section>
    {error && <div className="ac-alert error" role="alert">{error}</div>}{notice && <div className="ac-alert" role="status">{notice}</div>}
    <section className="ac-card"><h2>Destinos de recebimento</h2><p>Confira o documento, o titular e a chave Pix ou conta antes de aprovar. Qualquer alteração feita pela loja exige uma nova revisão.</p>
      {destinations.map(item => <div key={item.id} style={{ padding: '18px 0', borderTop: '1px solid #d5e3d5' }}><div className="ac-rowhead"><div><strong>{item.seller?.storeName || 'Loja'}</strong><p>Titular: {item.holderName} · Documento: {item.holderDocument}</p><p>{destinationLabel(item)}</p></div><span className="ac-status">{item.status === 'VERIFIED' ? 'Conferido' : item.status === 'REJECTED' ? 'Rejeitado' : 'Pendente'}</span></div>{item.reviewNote && <p>Nota da revisão: {item.reviewNote}</p>}{item.status === 'PENDING' && <div className="ac-actions"><button disabled={busy === item.id} onClick={() => void review(item, true)}>Conferir destino</button><button className="danger" disabled={busy === item.id} onClick={() => void review(item, false)}>Rejeitar</button></div>}</div>)}
      {destinations.length === 0 && <p>Nenhum vendedor cadastrou dados de recebimento ainda.</p>}
    </section>
    {orders.map(order => <article className="ac-card" key={order.orderId}><div className="ac-rowhead"><div><small>PEDIDO {order.orderId.slice(0, 8)} · {order.storeName}</small><h2>{money(order.sellerNetCents)} ao vendedor</h2></div><span className="ac-status">{labels[order.payoutState] || order.payoutState}</span></div><div className="ac-detail"><div><small>Venda</small>{money(order.totalCents)}</div><div><small>Comissão bruta</small>{money(order.commissionCents)}</div><div><small>Liberação</small>{order.payoutReleaseAt ? new Date(order.payoutReleaseAt).toLocaleDateString('pt-BR') : 'Após entrega'}</div></div>
      {order.payout ? <p>Transferência {order.payout.transferReference} · titular {order.payout.destinationSnapshot?.holderName || 'não informado'} · registrada em {new Date(order.payout.recordedAt).toLocaleString('pt-BR')}{order.payout.receiptUrl && <> · <a href={order.payout.receiptUrl} target="_blank" rel="noopener noreferrer">Ver comprovante informado</a></>}</p> : <>
        {order.destination && <p>Destino: {destinationLabel(order.destination)} · {order.destination.status === 'VERIFIED' ? 'conferido' : 'aguardando conferência'}</p>}
        {order.payoutState === 'READY_FOR_RECONCILIATION' && <div className="ac-actions"><button disabled={busy === order.orderId} onClick={() => void reconcile(order.orderId)}>Conferir cobrança no Asaas</button></div>}
        {checked[order.orderId] && <p role="status">Asaas: {checked[order.orderId].asaasStatus || 'sem status'} · {checked[order.orderId].eligible ? 'valor disponível para repasse' : 'repasse bloqueado'}</p>}
        {checked[order.orderId]?.eligible && <div className="ac-actions" style={{ alignItems: 'center', flexWrap: 'wrap' }}><input aria-label={`Referência da transferência do pedido ${order.orderId.slice(0, 8)}`} placeholder="Referência da transferência efetuada" minLength={8} maxLength={120} value={reference[order.orderId] || ''} onChange={event => setReference(current => ({ ...current, [order.orderId]: event.target.value }))}/><input aria-label="Link do comprovante da transferência" type="url" placeholder="Link HTTPS do comprovante (opcional)" value={receiptUrl[order.orderId] || ''} onChange={event => setReceiptUrl(current => ({ ...current, [order.orderId]: event.target.value }))}/><label><input type="checkbox" checked={!!confirmed[order.orderId]} onChange={event => setConfirmed(current => ({ ...current, [order.orderId]: event.target.checked }))}/> Confirmei o destinatário e já transferi ao vendedor fora do sistema</label><button disabled={busy === order.orderId || !confirmed[order.orderId] || (reference[order.orderId]?.trim().length || 0) < 8} onClick={() => void record(order.orderId)}>Registrar repasse</button></div>}
      </>}
    </article>)}
    {orders.length === 0 && <section className="ac-card"><p>Nenhum pedido pago para conciliação.</p></section>}
  </div>
}
