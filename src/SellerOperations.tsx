import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { savedToken } from './auth'
import { postSaleRequest, returnLabels, reasonLabels, type ReturnRequest, type SellerReview } from './postSale'
import './seller-operations.css'
import SellerFinance from './SellerFinance'
import SellerShippingZones from './SellerShippingZones'
import { DeliveryIssueThread, type DeliveryIssue } from './DeliveryIssues'

export type SellerTab = 'painel' | 'pedidos' | 'produtos' | 'novo' | 'entregas' | 'devolucoes' | 'avaliacoes' | 'financeiro' | 'estoque' | 'configuracoes'
type Listing = { id: string; title: string; status: string; stock: number; priceCents: number }
type Order = { id: string; status: string; returnStatus?: string | null; createdAt: string; paidAt: string | null; totalCents: number; subtotalCents: number; discountCents: number; commissionCents: number; sellerNetCents: number; trackingCode: string | null; shippingMinDays: number | null; shippingMaxDays: number | null; estimatedDelivery: { from: string; to: string } | null; recipientName?: string; street?: string; streetNumber?: string; city?: string; state?: string; items: { title: string; quantity: number }[] }
const base = import.meta.env.PROD ? '/api' : import.meta.env.VITE_API_BASE_URL || '/api'
const money = (value: number) => (value / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const paid = (order: Order) => ['PAID', 'SHIPPED', 'DELIVERED'].includes(order.status) && order.returnStatus !== 'REFUNDED'
const status: Record<string, string> = { PENDING_PAYMENT: 'Aguardando pagamento', PAID: 'Pago · enviar', SHIPPED: 'Enviado', DELIVERED: 'Entregue', CANCELLED: 'Cancelado' }

async function request<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const response = await fetch(`${base}${path}`, { method, headers: { Authorization: `Bearer ${savedToken() || ''}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
  const data = await response.json()
  if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(' · ') : data.message || 'Não foi possível carregar os dados.')
  return data as T
}

export default function SellerOperations({ tab }: { tab: SellerTab }) {
  const [orders, setOrders] = useState<Order[]>([])
  const [listings, setListings] = useState<Listing[]>([])
  const [returns, setReturns] = useState<ReturnRequest[]>([])
  const [reviews, setReviews] = useState<SellerReview[]>([])
  const [issues, setIssues] = useState<DeliveryIssue[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  async function load() {
    setLoading(true); setError('')
    try { const [o, l, r, v, d] = await Promise.all([request<Order[]>('/seller/orders'), request<Listing[]>('/seller/listings'), postSaleRequest<ReturnRequest[]>('/seller/returns'), postSaleRequest<SellerReview[]>('/seller/reviews'), postSaleRequest<DeliveryIssue[]>('/seller/delivery-issues')]); setOrders(o); setListings(l); setReturns(r); setReviews(v); setIssues(d) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível carregar o painel.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [])
  const settled = orders.filter(paid)
  const revenue = settled.reduce((sum, order) => sum + order.subtotalCents - order.discountCents, 0)
  const net = settled.reduce((sum, order) => sum + order.sellerNetCents, 0)
  const active = listings.filter(listing => listing.status === 'ACTIVE')
  const dateOnly = (value: string) => new Date(`${value}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  const delayed = orders.filter(order => order.status === 'PAID' && !!order.paidAt && Date.now() - new Date(order.paidAt).getTime() >= 48 * 60 * 60 * 1000)
  const lowStock = active.filter(listing => listing.stock <= 2)
  const months = useMemo(() => Array.from({ length: 6 }, (_, index) => {
    const date = new Date(); date.setDate(1); date.setMonth(date.getMonth() - 5 + index)
    return { key: `${date.getFullYear()}-${date.getMonth()}`, label: date.toLocaleDateString('pt-BR', { month: 'short' }), value: settled.filter(order => { const d = new Date(order.paidAt || order.createdAt); return d.getFullYear() === date.getFullYear() && d.getMonth() === date.getMonth() }).reduce((sum, order) => sum + order.subtotalCents - order.discountCents, 0) }
  }), [orders])
  const max = Math.max(1, ...months.map(month => month.value))
  async function ship(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const trackingCode = String(fields.get('trackingCode') || '').trim()
    const invoiceKey = String(fields.get('invoiceKey') || '').trim()
    setBusy(true); setError(''); setNotice('')
    try { await request(`/seller/orders/${id}/ship`, 'POST', { trackingCode, ...(invoiceKey ? { invoiceKey } : {}) }); setNotice('Envio registrado.'); await load() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível registrar o envio.') }
    finally { setBusy(false) }
  }
  async function correctTracking(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault()
    const trackingCode = String(new FormData(event.currentTarget).get('trackingCode') || '').trim()
    setBusy(true); setError(''); setNotice('')
    try { await request(`/seller/orders/${id}/tracking`, 'PATCH', { trackingCode }); setNotice('Código de rastreio atualizado.'); await load() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível corrigir o rastreio.') }
    finally { setBusy(false) }
  }
  if (loading) return <div className="so-state" role="status">Carregando dados da loja...</div>
  return <div className="so-content"><div className="so-title"><div><span>VISÃO DA LOJA</span><h2>{({ painel: 'Painel', pedidos: 'Pedidos', produtos: 'Produtos', novo: 'Novo produto', entregas: 'Entregas', devolucoes: 'Devoluções', avaliacoes: 'Avaliações', financeiro: 'Financeiro', estoque: 'Estoque', configuracoes: 'Configurações' } as Record<SellerTab, string>)[tab]}</h2><p>Dados da sua loja, atualizados a partir dos anúncios e pedidos.</p></div><button onClick={() => void load()}>Atualizar</button></div>
    {error && <p className="so-error" role="alert">{error}</p>}{notice && <p className="so-notice" role="status">{notice}</p>}
    {tab === 'painel' && <><div className="so-metrics"><div><span>Vendas registradas</span><strong>{money(revenue)}</strong><small>Pedidos com pagamento registrado</small></div><div><span>Pedidos</span><strong>{orders.length}</strong><small>{orders.filter(order => order.status === 'PAID').length} aguardando envio</small></div><div><span>Ticket médio</span><strong>{money(settled.length ? Math.round(revenue / settled.length) : 0)}</strong><small>Pedidos pagos</small></div><div><span>Produtos ativos</span><strong>{active.length}</strong><small>{listings.filter(item => item.status === 'IN_REVIEW').length} em análise</small></div><div><span>Estoque baixo</span><strong>{lowStock.length}</strong><small>Até 2 unidades</small></div><div><span>Valor líquido estimado</span><strong>{money(net)}</strong><small>Antes de taxas externas e repasse</small></div></div><div className="so-charts"><section><h3>Vendas por mês</h3><p>Últimos seis meses com pagamento registrado</p><div className="so-bars" role="img" aria-label={months.map(month => `${month.label}: ${money(month.value)}`).join(', ')}>{months.map((month, i) => <div key={month.key}><i style={{ height: `${Math.max(3, month.value / max * 100)}%`, background: ['#4a9d88','#5e9ce0','#a275e0','#e5a75f','#62b4c6','#81a365'][i] }}/><small>{month.label}</small></div>)}</div></section><section><h3>Status dos pedidos</h3><p>Distribuição atual</p><div className="so-status-chart">{Object.entries(status).map(([key, label]) => { const count = orders.filter(order => order.status === key).length; return <div key={key}><span>{label}</span><b>{count}</b><i style={{ width: `${orders.length ? Math.max(3, count / orders.length * 100) : 0}%` }}/></div> })}</div></section></div><div className="so-alert"><strong>Precisam de atenção</strong><p>{orders.filter(order => order.status === 'PAID').length} pedidos pagos aguardando envio · {lowStock.length} produtos com estoque baixo · {delayed.length} pagos há mais de 48h sem envio.</p></div></>}
    {tab === 'entregas' && <SellerShippingZones/>}
    {(tab === 'pedidos' || tab === 'entregas') && <div className="so-list">{orders.filter(order => tab === 'pedidos' || ['PAID','SHIPPED','DELIVERED'].includes(order.status)).map(order => <article key={order.id}><header><div><small>PEDIDO {order.id.slice(0, 8)} · {new Date(order.createdAt).toLocaleDateString('pt-BR')}</small><h3>{order.items.map(item => `${item.title} × ${item.quantity}`).join(', ')}</h3></div><span>{status[order.status] || order.status}</span></header><p>Total: {money(order.totalCents)} · Líquido estimado: {money(order.sellerNetCents)}</p>{order.recipientName && <p>Destinatário: {order.recipientName} · {order.street}, {order.streetNumber} · {order.city}/{order.state}</p>}{delayed.some(item => item.id === order.id) && <p className="so-error">Pedido pago há mais de 48 horas. Verifique o envio com prioridade.</p>}{order.estimatedDelivery && <p className="so-estimate">Previsão informada ao comprador: {dateOnly(order.estimatedDelivery.from)} a {dateOnly(order.estimatedDelivery.to)} (dias úteis, sem feriados).</p>}{order.status === 'PAID' && order.shippingMinDays && <p className="so-estimate">Prazo após o envio: {order.shippingMinDays} a {order.shippingMaxDays} dias úteis.</p>}{order.trackingCode && <p>Rastreio: <strong>{order.trackingCode}</strong></p>}{issues.find(issue => issue.orderId === order.id) && <DeliveryIssueThread issue={issues.find(issue => issue.orderId === order.id)!} role="seller" onChanged={load}/>}{order.status === 'SHIPPED' && <form onSubmit={event => void correctTracking(event, order.id)}><input required minLength={4} name="trackingCode" defaultValue={order.trackingCode || ''} aria-label="Corrigir código de rastreio"/><button disabled={busy}>Corrigir rastreio</button></form>}{order.status === 'PAID' && <form onSubmit={event => void ship(event, order.id)}><input required minLength={4} name="trackingCode" placeholder="Código de rastreio" aria-label="Código de rastreio"/><input name="invoiceKey" placeholder="Chave NF-e da venda, se aplicável" aria-label="Chave NF-e da venda"/><button disabled={busy}>Registrar envio</button></form>}</article>)}{orders.filter(order => tab === 'pedidos' || ['PAID','SHIPPED','DELIVERED'].includes(order.status)).length === 0 && <section className="so-empty"><div className="so-empty-icon" aria-hidden="true">↗</div><span>OPERAÇÃO DA LOJA</span><h3>{tab === 'entregas' ? 'Nenhuma entrega por enquanto' : 'Seus pedidos aparecerão aqui'}</h3><p>{tab === 'entregas' ? 'Quando um pedido for pago, você poderá registrar o envio e acompanhar o rastreio nesta área.' : 'Os pedidos feitos pelos clientes serão exibidos aqui, com status, valores e detalhes para preparar o envio.'}</p><div className="so-empty-steps"><div><b>01</b><strong>Publique seus produtos</strong><small>Envie os anúncios para análise da equipe.</small></div><div><b>02</b><strong>Receba pedidos</strong><small>Acompanhe o pagamento e os itens vendidos.</small></div><div><b>03</b><strong>Prepare a entrega</strong><small>Registre o rastreio após a confirmação.</small></div></div></section>}</div>}
    {tab === 'devolucoes' && <div className="so-list">{returns.map(item => <article key={item.id}><header><h3>Pedido {item.orderId.slice(0, 8)}</h3><span>{returnLabels[item.status] || item.status}</span></header><p>Motivo: {reasonLabels[item.reason] || item.reason}</p>{item.details && <p>{item.details}</p>}{item.adminNote && <p>Equipe DialHarbor: {item.adminNote}</p>}<p>O admin decide a solicitação e registra o estorno manualmente.</p></article>)}{returns.length === 0 && <p>Nenhuma devolução solicitada.</p>}</div>}
    {tab === 'avaliacoes' && <div className="so-list">{reviews.map(item => <article key={item.id}><header><h3>{'★'.repeat(item.rating)} · Pedido {item.orderId.slice(0, 8)}</h3><span>{new Date(item.createdAt).toLocaleDateString('pt-BR')}</span></header><p>{item.comment || 'Avaliação sem comentário.'}</p></article>)}{reviews.length === 0 && <p>Nenhuma avaliação publicada ainda.</p>}</div>}    {tab === 'financeiro' && <SellerFinance />}
    {tab === 'estoque' && <div className="so-list">{listings.map(item => <article key={item.id}><header><h3>{item.title}</h3><span>{item.status}</span></header><p>{item.stock} unidades · {money(item.priceCents)}</p></article>)}{listings.length === 0 && <p>Não há produtos cadastrados.</p>}</div>}
  </div>
}
