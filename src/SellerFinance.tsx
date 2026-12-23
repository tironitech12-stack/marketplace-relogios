import { useEffect, useState, type FormEvent } from 'react'
import { savedToken } from './auth'

type Destination = { id: string; kind: 'PIX' | 'BANK'; holderName: string; holderDocument: string; pixKeyType: string | null; pixKey: string | null; bankCode: string | null; agency: string | null; account: string | null; accountDigit: string | null; accountType: string | null; status: string; reviewNote: string | null; version: number }
type FinanceOrder = { orderId: string; totalCents: number; commissionCents: number; sellerNetCents: number; payoutReleaseAt: string | null; payoutState: string; payout: { amountCents: number; transferReference: string; recordedAt: string; receiptUrl: string | null } | null }
const money = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const labels: Record<string, string> = { RECORDED: 'Repasse registrado', PAYOUT_EXCEPTION: 'Repasse em revisão', BLOCKED_RETURN: 'Devolução em análise', BLOCKED_DELIVERY_ISSUE: 'Ocorrência de entrega aberta', AWAITING_DELIVERY: 'Aguardando entrega', ON_HOLD: 'Prazo de segurança', PAYMENT_REVIEW: 'Pagamento em revisão', DESTINATION_REVIEW: 'Destino de recebimento pendente', READY_FOR_RECONCILIATION: 'Aguardando conferência do marketplace' }

async function request<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const response = await fetch(`/api${path}`, { method, headers: { Authorization: `Bearer ${savedToken() || ''}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
  const data = await response.json()
  if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(' · ') : data.message || 'Operação não concluída.')
  return data as T
}

export default function SellerFinance() {
  const [orders, setOrders] = useState<FinanceOrder[]>([])
  const [destination, setDestination] = useState<Destination | null>(null)
  const [storeDocument, setStoreDocument] = useState('')
  const [kind, setKind] = useState<'PIX' | 'BANK'>('PIX')
  const [holderName, setHolderName] = useState('')
  const [pixKeyType, setPixKeyType] = useState('CPF')
  const [pixKey, setPixKey] = useState('')
  const [bankCode, setBankCode] = useState('')
  const [agency, setAgency] = useState('')
  const [account, setAccount] = useState('')
  const [accountDigit, setAccountDigit] = useState('')
  const [accountType, setAccountType] = useState('CHECKING')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    let active = true
    Promise.all([request<FinanceOrder[]>('/seller/finance'), request<Destination | null>('/seller/finance/destination'), request<{ document: string }>('/sellers/me')])
      .then(([rows, current, seller]) => {
        if (!active) return
        setOrders(rows); setDestination(current); setStoreDocument(seller.document.replace(/\D/g, ''))
        if (current) { setKind(current.kind); setHolderName(current.holderName); setPixKeyType(current.pixKeyType || 'CPF'); setPixKey(current.pixKey || ''); setBankCode(current.bankCode || ''); setAgency(current.agency || ''); setAccount(current.account || ''); setAccountDigit(current.accountDigit || ''); setAccountType(current.accountType || 'CHECKING') }
      }).catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Falha ao carregar financeiro.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(''); setNotice('')
    try {
      const data = await request<Destination>('/seller/finance/destination', 'PUT', { kind, holderName, holderDocument: storeDocument, ...(kind === 'PIX' ? { pixKeyType, pixKey } : { bankCode, agency, account, accountDigit, accountType }) })
      setDestination(data); setNotice('Dados salvos. A equipe DialHarbor precisa conferir o destino antes do repasse.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível salvar os dados.') }
    finally { setSaving(false) }
  }
  if (loading) return <p role="status">Carregando repasses...</p>
  const paid = orders.filter(order => order.payout)
  return <>
    {error && <p className="so-error" role="alert">{error}</p>}{notice && <p className="so-notice" role="status">{notice}</p>}
    <div className="so-list"><article><h3>Onde você recebe os repasses</h3><p>Use uma chave Pix ou conta bancária da própria loja. Alterações precisam de nova conferência pela equipe.</p>
      {destination && <p><strong>Status:</strong> {destination.status === 'VERIFIED' ? 'Conferido' : destination.status === 'REJECTED' ? 'Rejeitado' : 'Aguardando conferência'}{destination.reviewNote ? ` · ${destination.reviewNote}` : ''}</p>}
      <form onSubmit={event => void save(event)} style={{ display: 'grid', gap: 12, maxWidth: 720 }}>
        <label>Tipo de destino<select value={kind} onChange={event => setKind(event.target.value as 'PIX' | 'BANK')}><option value="PIX">Chave Pix</option><option value="BANK">Conta bancária</option></select></label>
        <label>Nome do titular<input required minLength={3} maxLength={120} value={holderName} onChange={event => setHolderName(event.target.value)} /></label>
        <label>Documento do titular<input value={storeDocument} readOnly aria-describedby="payout-document-help" /></label><small id="payout-document-help">O documento deve ser o mesmo cadastrado para a loja.</small>
        {kind === 'PIX' ? <><label>Tipo de chave<select value={pixKeyType} onChange={event => setPixKeyType(event.target.value)}><option value="CPF">CPF</option><option value="CNPJ">CNPJ</option><option value="EMAIL">E-mail</option><option value="PHONE">Telefone com +55</option><option value="EVP">Chave aleatória</option></select></label><label>Chave Pix<input required maxLength={120} value={pixKey} onChange={event => setPixKey(event.target.value)} /></label></> : <><label>Código do banco<input required inputMode="numeric" value={bankCode} onChange={event => setBankCode(event.target.value)} /></label><label>Agência sem dígito<input required inputMode="numeric" value={agency} onChange={event => setAgency(event.target.value)} /></label><label>Conta sem dígito<input required inputMode="numeric" value={account} onChange={event => setAccount(event.target.value)} /></label><label>Dígito da conta<input required value={accountDigit} onChange={event => setAccountDigit(event.target.value)} /></label><label>Tipo de conta<select value={accountType} onChange={event => setAccountType(event.target.value)}><option value="CHECKING">Corrente</option><option value="SAVINGS">Poupança</option></select></label></>}
        <button disabled={saving} type="submit">{saving ? 'Salvando...' : 'Salvar destino de recebimento'}</button>
      </form>
    </article></div>
    <div className="so-metrics" style={{ marginTop: 20 }}><div><span>Valor líquido dos pedidos</span><strong>{money(orders.reduce((sum, order) => sum + order.sellerNetCents, 0))}</strong><small>Inclui pedidos ainda em entrega e análise</small></div><div><span>Repasses registrados</span><strong>{money(paid.reduce((sum, order) => sum + (order.payout?.amountCents || 0), 0))}</strong><small>{paid.length} pedidos</small></div></div>
    <p>O marketplace confere o pagamento e registra cada repasse após a transferência.</p>
    <div className="so-list">{orders.map(order => <article key={order.orderId}><header><div><small>PEDIDO {order.orderId.slice(0, 8)}</small><h3>{money(order.sellerNetCents)} líquido</h3></div><span>{labels[order.payoutState] || order.payoutState}</span></header><p>Venda {money(order.totalCents)} · Comissão {money(order.commissionCents)}</p><p>{order.payout ? `Transferência ${order.payout.transferReference} registrada em ${new Date(order.payout.recordedAt).toLocaleDateString('pt-BR')}` : order.payoutReleaseAt ? `Prazo mínimo: ${new Date(order.payoutReleaseAt).toLocaleDateString('pt-BR')}` : 'O prazo começa após a confirmação da entrega.'}</p>{order.payout?.receiptUrl && <a href={order.payout.receiptUrl} target="_blank" rel="noopener noreferrer">Ver comprovante informado</a>}</article>)}{orders.length === 0 && <p>Nenhuma venda paga ainda.</p>}</div>
  </>
}
