import { useMemo } from 'react'
import './admin-charts.css'

type Order = { id: string; status: string; returnRequest?: { status: string } | null; totalCents: number; paidAt: string | null }
const money = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const categories = [
  { status: 'PENDING_PAYMENT', label: 'Aguardando', color: '#e9ad52' },
  { status: 'PAID', label: 'Pago', color: '#53a58a' },
  { status: 'SHIPPED', label: 'Enviado', color: '#6e86c9' },
  { status: 'DELIVERED', label: 'Entregue', color: '#ba74a9' },
  { status: 'CANCELLED', label: 'Cancelado', color: '#d67973' },
] as const

export default function AdminCharts({ orders }: { orders: Order[] }) {
  const monthly = useMemo(() => {
    const now = new Date()
    return Array.from({ length: 6 }, (_, index) => {
      const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + index, 1))
      const value = orders.filter(order => order.paidAt && order.returnRequest?.status !== 'REFUNDED' && ['PAID', 'SHIPPED', 'DELIVERED'].includes(order.status) && new Date(order.paidAt).getUTCFullYear() === date.getUTCFullYear() && new Date(order.paidAt).getUTCMonth() === date.getUTCMonth()).reduce((sum, order) => sum + order.totalCents, 0)
      return { label: date.toLocaleDateString('pt-BR', { month: 'short', timeZone: 'UTC' }).replace('.', ''), value }
    })
  }, [orders])
  const maximum = Math.max(...monthly.map(month => month.value), 1)
  const count = orders.length
  let accumulated = 0
  const slices = categories.map(category => {
    const size = count ? orders.filter(order => order.status === category.status).length / count * 100 : 0
    const start = accumulated
    accumulated += size
    return { ...category, size, start, end: accumulated }
  })
  const gradient = count ? `conic-gradient(${slices.map(slice => `${slice.color} ${slice.start}% ${slice.end}%`).join(', ')})` : 'conic-gradient(#dce6df 0 100%)'
  return <section className="ac-charts" aria-label="Gráficos do marketplace">
    <div className="ac-chart-card"><div className="ac-chart-head"><div><span>DESEMPENHO</span><h2>Vendas registradas</h2></div><small>Últimos 6 meses</small></div><p>Pedidos marcados como pagos, enviados ou entregues, pelo mês do pagamento.</p><div className="ac-bar-chart" role="img" aria-label={`Vendas mensais: ${monthly.map(month => `${month.label} ${money(month.value)}`).join(', ')}`}>
      {monthly.map((month, index) => <div className="ac-bar-slot" key={`${month.label}-${index}`} title={`${month.label}: ${money(month.value)}`}><span className="ac-bar-value">{month.value ? money(month.value) : '—'}</span><div className="ac-bar-track"><div className="ac-bar" style={{ height: `${month.value ? Math.max(month.value / maximum * 100, 5) : 2}%`, animationDelay: `${index * 90}ms` }}/></div><span className="ac-bar-label">{month.label}</span></div>)}
    </div>{monthly.every(month => month.value === 0) && <div className="ac-chart-empty">As vendas aparecerão aqui quando houver pagamentos registrados.</div>}</div>
    <div className="ac-chart-card"><div className="ac-chart-head"><div><span>OPERAÇÃO</span><h2>Status dos pedidos</h2></div><small>{count} {count === 1 ? 'pedido' : 'pedidos'}</small></div><p>Distribuição de todos os pedidos registrados no marketplace.</p><div className="ac-donut-layout"><div className="ac-donut" style={{ background: gradient }} role="img" aria-label={`Status dos pedidos: ${slices.map(slice => `${slice.label} ${Math.round(slice.size)}%`).join(', ')}`}><div><strong>{count}</strong><small>pedidos</small></div></div><div className="ac-legend">{slices.map(slice => <div key={slice.status}><i style={{ backgroundColor: slice.color }}/><span>{slice.label}</span><strong>{count ? Math.round(slice.size) : 0}%</strong></div>)}</div></div></div>
  </section>
}
