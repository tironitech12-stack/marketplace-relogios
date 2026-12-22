import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { ArrowDownToLine, Boxes, CircleCheck, CreditCard, PlugZap, Ticket, Truck } from 'lucide-react'
import { savedToken } from './auth'
import './admin-more.css'

export type MoreTab = 'allProducts' | 'catalog' | 'coupons' | 'deliveries' | 'reports' | 'finance' | 'integrations'
type Product = { id: string; title: string; kind: 'WATCH' | 'STRAP'; status: string; priceCents: number; stock: number; seller: { storeName: string } }
type Coupon = { id: string; code: string; percentOff: number; expiresAt: string; maxUses: number; usedCount: number; active: boolean }
type Order = { id: string; createdAt: string; paidAt: string | null; shippedAt: string | null; deliveredAt: string | null; trackingCode: string | null; status: string; returnRequest?: { status: string } | null; totalCents: number; commissionCents: number; sellerNetCents: number; seller: { storeName: string }; buyer: { name: string } }
type Integration = { database: { configured: boolean }; storage: { configured: boolean; publicBucket: string; proofBucket: string }; payments: { provider: string; enabled: boolean }; commissionBps: number }
const base = import.meta.env.PROD ? '/api' : import.meta.env.VITE_API_BASE_URL || '/api'
const money = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const paid = (order: Order) => ['PAID', 'SHIPPED', 'DELIVERED'].includes(order.status) && !!order.paidAt && order.returnRequest?.status !== 'REFUNDED'

async function api<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const response = await fetch(`${base}${path}`, { method, headers: { Authorization: `Bearer ${savedToken() || ''}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
  const data = await response.json()
  if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(' · ') : data.message || 'Falha ao carregar dados.')
  return data as T
}

export default function AdminMore({ tab, orders, query, refreshVersion }: { tab: MoreTab; orders: Order[]; query: string; refreshVersion: number }) {
  const [products, setProducts] = useState<Product[]>([])
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [integration, setIntegration] = useState<Integration | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [code, setCode] = useState('')
  const [percent, setPercent] = useState('10')
  const [expires, setExpires] = useState('')
  const [limit, setLimit] = useState('100')
  const [month, setMonth] = useState('all')

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true); setError('')
      try {
        if (tab === 'allProducts' || tab === 'catalog') {
          const statuses = ['DRAFT', 'IN_REVIEW', 'ACTIVE', 'REJECTED', 'SUSPENDED']
          const lists = await Promise.all(statuses.map(status => api<Product[]>(`/admin/listings?status=${status}`)))
          if (!cancelled) setProducts(lists.flat())
        }
        if (tab === 'coupons') { const list = await api<Coupon[]>('/admin/coupons'); if (!cancelled) setCoupons(list) }
        if (tab === 'integrations') { const status = await api<Integration>('/admin/integrations'); if (!cancelled) setIntegration(status) }
      } catch (cause) { if (!cancelled) setError(cause instanceof Error ? cause.message : 'Erro ao consultar a API.') }
      finally { if (!cancelled) setLoading(false) }
    }
    void load()
    return () => { cancelled = true }
  }, [tab, refreshVersion])

  async function createCoupon(event: FormEvent) {
    event.preventDefault(); setError(''); setNotice('')
    try {
      const expiry = new Date(`${expires}T23:59:59`)
      if (Number.isNaN(expiry.getTime())) throw new Error('Informe uma validade válida.')
      await api('/admin/coupons', 'POST', { code: code.trim().toUpperCase(), percentOff: Number(percent), expiresAt: expiry.toISOString(), maxUses: Number(limit) })
      setCoupons(await api<Coupon[]>('/admin/coupons')); setNotice('Cupom criado com sucesso.'); setCode('')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Erro ao criar cupom.') }
  }
  async function toggleCoupon(coupon: Coupon) {
    setError(''); setNotice('')
    try { await api(`/admin/coupons/${coupon.id}`, 'PATCH', { active: !coupon.active }); setCoupons(await api<Coupon[]>('/admin/coupons')); setNotice(coupon.active ? 'Cupom pausado.' : 'Cupom ativado.') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Erro ao alterar cupom.') }
  }
  const months = useMemo(() => [...new Set(orders.filter(paid).map(order => order.paidAt!.slice(0, 7)))].sort().reverse(), [orders])
  const search = query.toLocaleLowerCase('pt-BR')
  const visibleProducts = products.filter(p => [p.title, p.seller.storeName, p.kind, p.status].some(value => value.toLocaleLowerCase('pt-BR').includes(search)))
  const visibleCoupons = coupons.filter(c => c.code.toLocaleLowerCase('pt-BR').includes(search))
  const reportOrders = orders.filter(order => paid(order) && (month === 'all' || order.paidAt!.startsWith(month)) && [order.id, order.seller.storeName, order.buyer.name].some(value => value.toLocaleLowerCase('pt-BR').includes(search)))
  const sales = reportOrders.reduce((sum, order) => sum + order.totalCents, 0)
  const commission = reportOrders.reduce((sum, order) => sum + order.commissionCents, 0)
  const sellerNet = reportOrders.reduce((sum, order) => sum + order.sellerNetCents, 0)
  function exportCsv() {
    const rows = [['Pedido', 'Data do pagamento', 'Loja', 'Valor em centavos', 'Comissão em centavos', 'Líquido do vendedor em centavos'], ...reportOrders.map(o => [o.id, o.paidAt || '', o.seller.storeName, String(o.totalCents), String(o.commissionCents), String(o.sellerNetCents)])]
    const csv = '\uFEFF' + rows.map(row => row.map(value => `"${value.replaceAll('"', '""')}"`).join(';')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = `dialharbor-relatorio-${month}.csv`; link.click(); URL.revokeObjectURL(url)
  }
  const delayed = orders.filter(o => o.status === 'PAID' && !!o.paidAt && Date.now() - new Date(o.paidAt).getTime() >= 48 * 60 * 60 * 1000)
  const delivered = orders.filter(o => ['PAID', 'SHIPPED', 'DELIVERED'].includes(o.status) && [o.id, o.seller.storeName, o.buyer.name, o.trackingCode || ''].some(value => value.toLocaleLowerCase('pt-BR').includes(search)))
  const financialMetrics = [['Vendas registradas', money(sales), CreditCard], ['Comissão bruta', money(commission), CircleCheck], ['Pedidos pagos', reportOrders.length, Boxes]] as const
  return <div className="am-wrap">
    {error && <p className="am-alert error" role="alert">{error}</p>}{notice && <p className="am-alert" role="status">{notice}</p>}{loading && <p role="status">Consultando a API...</p>}
    {tab === 'allProducts' && <section className="am-card"><div className="am-section-title"><Boxes/><div><h2>Todos os anúncios</h2><p>Rascunhos, anúncios em revisão, ativos, rejeitados e suspensos.</p></div><span>{products.length} produtos</span></div><div className="am-table"><table><thead><tr><th>Produto</th><th>Loja</th><th>Tipo</th><th>Preço</th><th>Estoque</th><th>Status</th></tr></thead><tbody>{visibleProducts.map(p => <tr key={p.id}><td>{p.title}</td><td>{p.seller.storeName}</td><td>{p.kind === 'WATCH' ? 'Relógio' : 'Pulseira'}</td><td>{money(p.priceCents)}</td><td>{p.stock}</td><td><span className={`am-tag ${p.status.toLowerCase()}`}>{p.status}</span></td></tr>)}</tbody></table></div>{!loading && products.length === 0 && <p>Nenhum produto cadastrado.</p>}</section>}
    {tab === 'catalog' && <><div className="am-grid">{(['WATCH', 'STRAP'] as const).map(kind => <section className="am-card am-category" key={kind}><span>{kind === 'WATCH' ? '⌚' : '◉'}</span><h2>{kind === 'WATCH' ? 'Relógios' : 'Pulseiras'}</h2><strong>{products.filter(p => p.kind === kind && p.status === 'ACTIVE').length}</strong><p>ativos na vitrine · {products.filter(p => p.kind === kind && p.status === 'IN_REVIEW').length} em análise</p></section>)}</div><section className="am-card"><h2>Estado do catálogo</h2>{['ACTIVE', 'IN_REVIEW', 'DRAFT', 'REJECTED', 'SUSPENDED'].map(status => <div className="am-progress" key={status}><span>{status}</span><div><i style={{ width: `${products.length ? products.filter(p => p.status === status).length / products.length * 100 : 0}%` }}/></div><strong>{products.filter(p => p.status === status).length}</strong></div>)}</section></>}
    {tab === 'coupons' && <><section className="am-card"><div className="am-section-title"><Ticket/><div><h2>Novo cupom</h2><p>Desconto percentual com validade e limite total de usos por pedido. O desconto é custeado pelo vendedor.</p></div></div><form className="am-form" onSubmit={event => void createCoupon(event)}><label>Código<input required minLength={3} maxLength={32} value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="DialHarbor10"/></label><label>Desconto (%)<input required type="number" min={1} max={90} value={percent} onChange={e => setPercent(e.target.value)}/></label><label>Válido até<input required type="date" value={expires} onChange={e => setExpires(e.target.value)}/></label><label>Limite de usos<input required type="number" min={1} value={limit} onChange={e => setLimit(e.target.value)}/></label><button type="submit">Criar cupom</button></form></section><section className="am-card"><h2>Cupons cadastrados</h2><div className="am-table"><table><thead><tr><th>Código</th><th>Desconto</th><th>Validade</th><th>Usos</th><th>Status</th><th>Ação</th></tr></thead><tbody>{visibleCoupons.map(c => <tr key={c.id}><td><strong>{c.code}</strong></td><td>{c.percentOff}%</td><td>{new Date(c.expiresAt).toLocaleDateString('pt-BR')}</td><td>{c.usedCount}/{c.maxUses}</td><td><span className={`am-tag ${c.active && new Date(c.expiresAt) > new Date() ? 'active' : 'inactive'}`}>{!c.active ? 'Pausado' : new Date(c.expiresAt) <= new Date() ? 'Vencido' : c.usedCount >= c.maxUses ? 'Esgotado' : 'Ativo'}</span></td><td><button onClick={() => void toggleCoupon(c)}>{c.active ? 'Pausar' : 'Ativar'}</button></td></tr>)}</tbody></table></div>{!loading && coupons.length === 0 && <p>Nenhum cupom criado.</p>}</section></>}
    {tab === 'deliveries' && <><div className="am-grid">{[['Aguardando envio', delivered.filter(o => o.status === 'PAID').length], ['Em trânsito', delivered.filter(o => o.status === 'SHIPPED').length], ['Entregues', delivered.filter(o => o.status === 'DELIVERED').length], ['Pago há mais de 48h sem envio', delayed.length]].map(([label, value]) => <div className="am-stat" key={label}><Truck size={19}/><span>{label}</span><strong>{value}</strong></div>)}</div><section className="am-card"><h2>Acompanhamento de entregas</h2><p>O vendedor registra o envio; o comprador confirma o recebimento. O painel acompanha esses eventos em tempo real pela API.</p><div className="am-table"><table><thead><tr><th>Pedido</th><th>Loja</th><th>Comprador</th><th>Rastreio</th><th>Envio</th><th>Status</th><th>Atenção</th></tr></thead><tbody>{delivered.map(o => <tr key={o.id}><td>{o.id.slice(0, 8)}</td><td>{o.seller.storeName}</td><td>{o.buyer.name}</td><td>{o.trackingCode || 'Aguardando'}</td><td>{o.shippedAt ? new Date(o.shippedAt).toLocaleDateString('pt-BR') : '—'}</td><td><span className={`am-tag ${o.status.toLowerCase()}`}>{o.status === 'PAID' ? 'Aguardando envio' : o.status === 'SHIPPED' ? 'Em trânsito' : 'Entregue'}</span></td><td>{delayed.some(item => item.id === o.id) ? 'Verificar com a loja' : '—'}</td></tr>)}</tbody></table></div>{delivered.length === 0 && <p>Sem entregas para acompanhar.</p>}</section></>}
    {(tab === 'reports' || tab === 'finance') && <><div className="am-report-tools"><label>Período <select value={month} onChange={e => setMonth(e.target.value)}><option value="all">Todo o período</option>{months.map(m => <option key={m} value={m}>{new Date(`${m}-01T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</option>)}</select></label>{tab === 'reports' && <button onClick={exportCsv}><ArrowDownToLine size={16}/> Exportar CSV</button>}</div><div className="am-grid">{financialMetrics.map(([label, value, Icon]) => <div className="am-stat" key={String(label)}><Icon size={19}/><span>{label as string}</span><strong>{value as string | number}</strong></div>)}</div><section className="am-card"><h2>{tab === 'reports' ? 'Relatório por loja' : 'Visão financeira'}</h2><p>{tab === 'reports' ? 'Valores de pedidos com pagamento registrado, agrupados por loja.' : 'A comissão é bruta. Lucro líquido e repasses efetivos dependem da integração de pagamentos e custos, que ainda não estão ativos.'}</p><div className="am-table"><table><thead><tr><th>Loja</th><th>Pedidos</th><th>Vendas</th><th>Comissão</th><th>Valor do vendedor</th></tr></thead><tbody>{[...new Set(reportOrders.map(o => o.seller.storeName))].map(store => { const rows = reportOrders.filter(o => o.seller.storeName === store); return <tr key={store}><td>{store}</td><td>{rows.length}</td><td>{money(rows.reduce((n, o) => n + o.totalCents, 0))}</td><td>{money(rows.reduce((n, o) => n + o.commissionCents, 0))}</td><td>{money(rows.reduce((n, o) => n + o.sellerNetCents, 0))}</td></tr> })}</tbody></table></div>{reportOrders.length === 0 && <p>Nenhum pagamento registrado neste período.</p>}{tab === 'finance' && <div className="am-finance-total"><span>Total atribuído aos vendedores</span><strong>{money(sellerNet)}</strong></div>}</section></>}
    {tab === 'integrations' && <><div className="am-grid">{integration && <><section className="am-card am-integration"><PlugZap/><h2>Banco de dados</h2><span className={`am-tag ${integration.database.configured ? 'active' : 'inactive'}`}>{integration.database.configured ? 'Configurado' : 'Não configurado'}</span><p>Cadastro, produtos e pedidos usam o PostgreSQL do projeto.</p></section><section className="am-card am-integration"><PlugZap/><h2>Supabase Storage</h2><span className={`am-tag ${integration.storage.configured ? 'active' : 'inactive'}`}>{integration.storage.configured ? 'Configurado' : 'Não configurado'}</span><p>Fotos públicas: {integration.storage.publicBucket}<br/>Provas privadas: {integration.storage.proofBucket}</p></section><section className="am-card am-integration"><PlugZap/><h2>{integration.payments.provider}</h2><span className={`am-tag ${integration.payments.enabled ? 'active' : 'inactive'}`}>{integration.payments.enabled ? 'Ativo' : 'Desativado'}</span><p>As cobranças permanecem desativadas. Comissão configurada: {(integration.commissionBps / 100).toLocaleString('pt-BR')}%.</p></section></>}</div><p className="am-note">Esta tela mostra o estado informado pela API. Chaves e segredos não são exibidos.</p></>}
  </div>
}
