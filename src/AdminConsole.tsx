import { useCallback, useEffect, useState } from 'react'
import { Boxes, ClipboardList, LayoutDashboard, Search, Store, Truck, Wallet } from 'lucide-react'
import { savedToken, type User } from './auth'
import './admin-console.css'
import './admin-polish.css'
import AdminCharts from './AdminCharts'
import AdminMore, { type MoreTab } from './AdminMore'
import AdminListingReview from './AdminListingReview'
import AdminPostSale from './AdminPostSale'
import AdminFinance from './AdminFinance'
import AdminDeliveryIssues from './AdminDeliveryIssues'

type Seller = { id: string; storeName: string; document: string; description: string; status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'; rejectionReason: string | null; phone: string | null; city: string | null; state: string | null; user: { name: string; email: string } }
type Listing = { id: string; title: string; kind: string; status: string; priceCents: number; photos: { purpose: string; position: number; url: string | null }[]; seller: { storeName: string } }
type Order = { id: string; createdAt: string; paidAt: string | null; shippedAt: string | null; deliveredAt: string | null; trackingCode: string | null; status: string; returnRequest?: { status: string } | null; totalCents: number; commissionCents: number; sellerNetCents: number; seller: { storeName: string }; buyer: { name: string } }
type Overview = { activeSellers: number; pendingSellers: number; suspendedSellers: number; activeListings: number; pendingListings: number; ordersToday: number; ordersAwaitingPayment: number; deliveriesInProgress: number; month: { orders: number; salesCents: number; commissionCents: number }; allTime: { orders: number; salesCents: number; commissionCents: number } }
type Tab = 'dashboard' | 'sellers' | 'products' | 'orders' | 'returns' | 'reviews' | MoreTab
const base = import.meta.env.PROD ? '/api' : import.meta.env.VITE_API_BASE_URL || '/api'
const money = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const sellerStatus = { PENDING: 'Aguardando', APPROVED: 'Ativo', REJECTED: 'Rejeitado', SUSPENDED: 'Suspenso' }
const orderStatus: Record<string, string> = { PENDING_PAYMENT: 'Aguardando pagamento', PAID: 'Pago', SHIPPED: 'Enviado', DELIVERED: 'Entregue', CANCELLED: 'Cancelado' }
const tabLabel: Record<Tab, string> = { dashboard: 'Painel do marketplace', sellers: 'Vendedores', products: 'Produtos', allProducts: 'Todos os produtos', catalog: 'Catálogo', coupons: 'Cupons', orders: 'Pedidos', returns: 'Devoluções', reviews: 'Avaliações', deliveries: 'Entregas', reports: 'Relatórios', finance: 'Financeiro', integrations: 'Integrações' }
const tabDescription: Record<Tab, string> = { dashboard: 'Resultados e operações do marketplace.', sellers: 'Revise cadastros e gerencie lojas.', products: 'Acompanhe os anúncios da plataforma.', allProducts: 'Todos os anúncios cadastrados.', catalog: 'Veja a composição da vitrine.', coupons: 'Crie e acompanhe descontos.', orders: 'Acompanhe as compras registradas.', returns: 'Analise solicitações e registre estornos manuais.', reviews: 'Modere as avaliações de compradores.', deliveries: 'Acompanhe envios e recebimentos.', reports: 'Explore e exporte dados de vendas.', finance: 'Vendas e comissão registradas.', integrations: 'Configuração dos serviços conectados.' }
async function api<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const response = await fetch(`${base}${path}`, { method, headers: { Authorization: `Bearer ${savedToken() || ''}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
  const data = await response.json()
  if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(' · ') : data.message || 'Operação não concluída.')
  return data as T
}

export default function AdminConsole({ user, onBack, onAccount, onLogout }: { user: User; onBack: () => void; onAccount: () => void; onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>('dashboard')
  const [overview, setOverview] = useState<Overview | null>(null)
  const [sellers, setSellers] = useState<Seller[]>([])
  const [listings, setListings] = useState<Listing[]>([])
  const [reviewId, setReviewId] = useState<string | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [refreshVersion, setRefreshVersion] = useState(0)
  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [summary, shops, review, active, suspended, allOrders] = await Promise.all([
        api<Overview>('/admin/dashboard'), api<Seller[]>('/admin/sellers/all'),
        api<Listing[]>('/admin/listings?status=IN_REVIEW'), api<Listing[]>('/admin/listings?status=ACTIVE'),
        api<Listing[]>('/admin/listings?status=SUSPENDED'), api<Order[]>('/admin/orders'),
      ])
      setOverview(summary); setSellers(shops); setListings([...review, ...active, ...suspended]); setOrders(allOrders)
      setRefreshVersion(value => value + 1)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Erro ao carregar painel.') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])
  async function action(path: string, success: string, needsReason = false) {
    let body: { reason: string } | undefined
    if (needsReason) { const reason = window.prompt('Informe o motivo:')?.trim(); if (!reason) return; body = { reason } }
    setBusy(true); setError(''); setNotice('')
    try { await api(path, 'POST', body); setNotice(success); await load() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Falha ao salvar.') }
    finally { setBusy(false) }
  }
  const match = (...values: unknown[]) => values.some(value => String(value ?? '').toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR')))
  const metrics = overview ? [
    ['Vendedores ativos', overview.activeSellers, `${overview.pendingSellers} aguardando análise`, Store],
    ['Produtos ativos', overview.activeListings, `${overview.pendingListings} em análise`, Boxes],
    ['Pedidos hoje', overview.ordersToday, `${overview.ordersAwaitingPayment} aguardando pagamento`, ClipboardList],
    ['Vendas do mês', money(overview.month.salesCents), `${overview.month.orders} pedidos com pagamento registrado`, Wallet],
    ['Comissão do mês', money(overview.month.commissionCents), 'Bruta, antes de taxas e custos', Wallet],
    ['Entregas em andamento', overview.deliveriesInProgress, `${overview.suspendedSellers} lojas suspensas`, Truck],
  ] as const : []
  const filteredSellers = sellers.filter(s => match(s.storeName, s.document, s.user.email, s.status))
  const filteredListings = listings.filter(l => match(l.title, l.seller.storeName, l.status))
  const filteredOrders = orders.filter(o => match(o.id, o.seller.storeName, o.buyer.name, o.status))
  return <main className="ac-shell"><aside className="ac-sidebar"><div className="ac-brand">DialHarbor <span>✦</span><small>ADMINISTRAÇÃO</small></div><nav aria-label="Administração">{([['dashboard', LayoutDashboard, 'Dashboard'], ['sellers', Store, 'Vendedores'], ['products', Boxes, 'Produtos'], ['allProducts', Boxes, 'Todos os produtos'], ['catalog', Boxes, 'Catálogo'], ['coupons', Wallet, 'Cupons'], ['orders', ClipboardList, 'Pedidos'], ['returns', ClipboardList, 'Devoluções'], ['reviews', Store, 'Avaliações'], ['deliveries', Truck, 'Entregas'], ['reports', LayoutDashboard, 'Relatórios'], ['finance', Wallet, 'Financeiro'], ['integrations', Store, 'Integrações']] as const).map(([key, Icon, label]) => <button key={key} className={tab === key ? 'active' : ''} onClick={() => { setTab(key); setQuery('') }}><Icon size={17}/>{label}{key === 'sellers' && overview?.pendingSellers ? <em>{overview.pendingSellers}</em> : null}</button>)}</nav><button className="ac-logout" onClick={onLogout}>Sair da conta</button><button className="ac-back" onClick={onBack}>← Voltar à vitrine</button></aside><div className="ac-work"><div className="ac-top"><label><Search size={17}/><input aria-label="Buscar nesta seção" placeholder={['dashboard','catalog','integrations'].includes(tab) ? 'Abra uma lista para buscar...' : 'Buscar nesta seção...'} disabled={['dashboard','catalog','integrations'].includes(tab)} value={query} onChange={e => setQuery(e.target.value)}/></label><button onClick={onAccount}>{user.name}<small>Administrador</small></button></div><div className="ac-content"><div className="ac-heading"><div><span>DialHarbor / GESTÃO</span><h1>{tabLabel[tab]}</h1><p>{tabDescription[tab]}</p></div><button onClick={() => void load()} disabled={loading}>Atualizar</button></div>{error && <div className="ac-alert error" role="alert">{error}</div>}{notice && <div className="ac-alert" role="status">{notice}</div>}{loading && <p role="status">Carregando dados...</p>}
  {tab === 'dashboard' && overview && <><div className="ac-metrics">{metrics.map(([label, value, note, Icon]) => <div className="ac-metric" key={label}><div><span>{label}</span><Icon size={19}/></div><strong>{value}</strong><small>{note}</small></div>)}</div><AdminCharts orders={orders}/><div className="ac-columns"><section className="ac-card"><h2>Resumo financeiro</h2><p>Vendas de pedidos marcados como pagos, enviados ou entregues. A comissão é bruta. Lucro líquido exige dados de taxas, repasses e custos que ainda não são registrados.</p><div><span>Vendas acumuladas</span><strong>{money(overview.allTime.salesCents)}</strong></div><div><span>Comissão acumulada</span><strong>{money(overview.allTime.commissionCents)}</strong></div><div><span>Pedidos com pagamento registrado</span><strong>{overview.allTime.orders}</strong></div></section><section className="ac-card"><h2>Precisam de atenção</h2><button onClick={() => setTab('sellers')}>{overview.pendingSellers} lojas aguardando aprovação →</button><button onClick={() => setTab('products')}>{overview.pendingListings} anúncios em análise →</button><button onClick={() => setTab('orders')}>{overview.ordersAwaitingPayment} pedidos aguardando pagamento →</button></section></div><section className="ac-card"><h2>Pedidos recentes</h2><div className="ac-scroll"><table><thead><tr><th>Pedido</th><th>Loja</th><th>Comprador</th><th>Valor</th><th>Status</th></tr></thead><tbody>{orders.slice(0, 5).map(o => <tr key={o.id}><td>{o.id.slice(0, 8)}</td><td>{o.seller.storeName}</td><td>{o.buyer.name}</td><td>{money(o.totalCents)}</td><td>{orderStatus[o.status] || o.status}</td></tr>)}</tbody></table></div>{orders.length === 0 && <p>Nenhum pedido registrado.</p>}</section></>}
  {tab === 'sellers' && !loading && <div className="ac-list">{filteredSellers.map(s => <article className="ac-card" key={s.id}><div className="ac-rowhead"><div><small>LOJA / {s.user.name}</small><h2>{s.storeName}</h2><p>{s.description}</p></div><span className={`ac-status ${s.status.toLowerCase()}`}>{sellerStatus[s.status]}</span></div><div className="ac-detail"><div><small>E-mail</small>{s.user.email}</div><div><small>Documento</small>{s.document}</div><div><small>Telefone</small>{s.phone || 'Não informado'}</div><div><small>Local</small>{[s.city, s.state].filter(Boolean).join(' / ') || 'Não informado'}</div></div>{s.rejectionReason && <p>Motivo: {s.rejectionReason}</p>}<div className="ac-actions">{s.status === 'PENDING' && <><button disabled={busy} onClick={() => void action(`/admin/sellers/${s.id}/approve`, 'Loja aprovada.')}>Aprovar</button><button className="danger" disabled={busy} onClick={() => void action(`/admin/sellers/${s.id}/reject`, 'Loja rejeitada.', true)}>Rejeitar</button></>}{s.status === 'APPROVED' && <button className="danger" disabled={busy} onClick={() => void action(`/admin/sellers/${s.id}/suspend`, 'Loja suspensa.', true)}>Suspender loja</button>}{s.status === 'SUSPENDED' && <button disabled={busy} onClick={() => void action(`/admin/sellers/${s.id}/reinstate`, 'Loja reativada.')}>Reativar loja</button>}{s.status === 'REJECTED' && <button disabled={busy} onClick={() => void action(`/admin/sellers/${s.id}/approve`, 'Loja aprovada.')}>Aprovar</button>}</div></article>)}{filteredSellers.length === 0 && <p>Nenhuma loja encontrada.</p>}</div>}
  {tab === 'products' && !loading && <section className="ac-card"><div className="ac-scroll"><table><thead><tr><th>Produto</th><th>Loja</th><th>Tipo</th><th>Preço</th><th>Status</th><th>Ação</th></tr></thead><tbody>{filteredListings.map(l => <tr key={l.id}><td><div className="ac-product-cell">{l.photos?.filter(photo => photo.purpose === 'PUBLIC' && photo.url).sort((a, b) => a.position - b.position)[0]?.url ? <img src={l.photos.filter(photo => photo.purpose === 'PUBLIC' && photo.url).sort((a, b) => a.position - b.position)[0].url!} alt={`Foto principal de ${l.title}`} loading="lazy"/> : <span className="ac-product-placeholder" aria-hidden="true">⌚</span>}<span>{l.title}</span></div></td><td>{l.seller.storeName}</td><td>{l.kind === 'WATCH' ? 'Relógio' : 'Pulseira'}</td><td>{money(l.priceCents)}</td><td>{l.status}</td><td>{l.status === 'IN_REVIEW' ? <button disabled={busy} onClick={() => setReviewId(l.id)}>Revisar fotos e dados</button> : l.status === 'ACTIVE' ? <button disabled={busy} onClick={() => void action(`/admin/listings/${l.id}/suspend`, 'Anúncio suspenso.', true)}>Suspender</button> : <button disabled={busy} onClick={() => void action(`/admin/listings/${l.id}/reinstate`, 'Anúncio reativado.')}>Reativar</button>}</td></tr>)}</tbody></table></div>{filteredListings.length === 0 && <p>Nenhum anúncio encontrado.</p>}</section>}
  {tab === 'products' && reviewId && <AdminListingReview id={reviewId} onClose={() => setReviewId(null)} onResolved={async message => { await load(); setNotice(message) }} />}  {tab === 'orders' && !loading && <section className="ac-card"><div className="ac-scroll"><table><thead><tr><th>Pedido</th><th>Data</th><th>Loja</th><th>Comprador</th><th>Valor</th><th>Comissão</th><th>Status</th></tr></thead><tbody>{filteredOrders.map(o => <tr key={o.id}><td>{o.id.slice(0, 8)}</td><td>{new Date(o.createdAt).toLocaleDateString('pt-BR')}</td><td>{o.seller.storeName}</td><td>{o.buyer.name}</td><td>{money(o.totalCents)}</td><td>{money(o.commissionCents)}</td><td>{orderStatus[o.status] || o.status}</td></tr>)}</tbody></table></div>{filteredOrders.length === 0 && <p>Nenhum pedido encontrado.</p>}</section>}{(tab === 'returns' || tab === 'reviews') && <AdminPostSale tab={tab} />}{tab === 'finance' && <AdminFinance refreshVersion={refreshVersion} />}{tab === 'deliveries' && <AdminDeliveryIssues/>}{(['allProducts','catalog','coupons','deliveries','reports','integrations'] as Tab[]).includes(tab) && <AdminMore tab={tab as MoreTab} orders={orders} query={query} refreshVersion={refreshVersion}/>}</div></div></main>
}
