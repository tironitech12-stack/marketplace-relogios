import { useEffect, useState, type FormEvent } from 'react'
import { postSaleRequest, reasonLabels, returnLabels, reviewLabels, type ReturnRequest, type SellerReview } from './postSale'
import './post-sale.css'
import './delivery-progress.css'
import { BuyerDeliveryIssue, type DeliveryIssue } from './DeliveryIssues'

type Order = { id: string; status: string; createdAt: string; paidAt: string | null; shippedAt: string | null; deliveredAt: string | null; cancelledAt: string | null; trackingCode: string | null; trackingUpdatedAt: string | null; totalCents: number; shippingCents: number; shippingMinDays: number | null; shippingMaxDays: number | null; estimatedDelivery: { from: string; to: string } | null; returnStatus: string | null; reviewStatus: string | null; seller: { storeName: string }; items: { title: string; quantity: number }[] }
const money = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const status: Record<string, string> = { PENDING_PAYMENT: 'Aguardando pagamento', PAID: 'Pago', SHIPPED: 'Enviado', DELIVERED: 'Entregue', CANCELLED: 'Cancelado' }
const date = (value: string) => new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
const day = (value: string) => new Date(`${value}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
function DeliveryProgress({ order }: { order: Order }) {
  const steps = [
    { label: 'Pedido criado', at: order.createdAt },
    { label: 'Pagamento confirmado', at: order.paidAt },
    { label: 'Enviado pela loja', at: order.shippedAt },
    ...(order.shippedAt && order.trackingUpdatedAt && new Date(order.trackingUpdatedAt).getTime() - new Date(order.shippedAt).getTime() > 60_000 ? [{ label: 'Rastreio atualizado', at: order.trackingUpdatedAt }] : []),
    { label: 'Recebimento confirmado', at: order.deliveredAt },
  ]
  const visibleSteps = order.status === 'CANCELLED' ? [steps[0], { label: 'Pedido cancelado', at: order.cancelledAt }] : steps
  const overdue = order.status === 'SHIPPED' && !!order.estimatedDelivery && new Date(`${order.estimatedDelivery.to}T23:59:59-03:00`).getTime() < Date.now()
  const latest = order.status === 'CANCELLED' ? 'Pedido cancelado. Confira o motivo nos detalhes.' : order.status === 'DELIVERED' ? 'Recebimento confirmado. Você pode avaliar a loja.' : order.status === 'SHIPPED' ? 'Pedido enviado. Acompanhe o código de rastreio informado pela loja.' : order.status === 'PAID' ? 'Pagamento confirmado. A loja está preparando o envio.' : 'Aguardando confirmação do pagamento.'
  return <section className="ps-delivery" aria-label="Acompanhamento da entrega"><h3>Acompanhamento</h3><p className="ps-delivery-current" role="status">{latest}</p>{order.estimatedDelivery && order.status === 'SHIPPED' && <p className={overdue ? 'ps-delivery-late' : 'ps-delivery-estimate'}><strong>{overdue ? 'Previsão ultrapassada' : 'Previsão de entrega'}:</strong> {day(order.estimatedDelivery.from)} a {day(order.estimatedDelivery.to)}. Dias úteis, sem considerar feriados. {overdue ? 'Consulte o rastreio e entre em contato com a loja se precisar.' : 'Esta é uma estimativa, não uma confirmação da transportadora.'}</p>}<ol>{visibleSteps.map(step => <li key={step.label} className={step.at ? 'done' : ''}><span aria-hidden="true"/><div><strong>{step.label}</strong><small>{step.at ? date(step.at) : 'Aguardando'}</small></div></li>)}</ol>{order.status === 'SHIPPED' && <p>Se o pedido ainda não chegou, aguarde a entrega antes de confirmar o recebimento.</p>}{order.trackingCode && <p><strong>Código de rastreio:</strong> <code>{order.trackingCode}</code> <button type="button" className="ps-copy-tracking" onClick={() => void navigator.clipboard.writeText(order.trackingCode || '')}>Copiar</button></p>}</section>
}

export default function CustomerOrders({ onBack }: { onBack: () => void }) {
  const [orders, setOrders] = useState<Order[]>([])
  const [returns, setReturns] = useState<ReturnRequest[]>([])
  const [reviews, setReviews] = useState<SellerReview[]>([])
  const [issues, setIssues] = useState<DeliveryIssue[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  async function load() {
    setLoading(true); setError('')
    try { const [o, r, v, d] = await Promise.all([postSaleRequest<Order[]>('/orders'), postSaleRequest<ReturnRequest[]>('/buyer/returns'), postSaleRequest<SellerReview[]>('/buyer/reviews'), postSaleRequest<DeliveryIssue[]>('/buyer/delivery-issues')]); setOrders(o); setReturns(r); setReviews(v); setIssues(d) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível carregar seus pedidos.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [])
  async function act(path: string, body?: object) {
    setBusy(true); setError(''); setNotice('')
    try { await postSaleRequest(path, 'POST', body); setNotice('Informação registrada.'); await load() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível concluir.') }
    finally { setBusy(false) }
  }
  function submitReturn(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault(); const data = new FormData(event.currentTarget)
    void act(`/buyer/orders/${id}/return`, { reason: data.get('reason'), details: String(data.get('details') || '').trim() })
  }
  function submitReview(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault(); const data = new FormData(event.currentTarget)
    void act(`/buyer/orders/${id}/review`, { rating: Number(data.get('rating')), comment: String(data.get('comment') || '').trim() })
  }
  return <main className="ps-page"><div className="ps-container"><button className="ps-back" onClick={onBack}>← Voltar à vitrine</button><div className="ps-heading"><span>MINHA CONTA / COMPRAS</span><h1>Meus pedidos</h1><p>Acompanhe entregas, solicite devoluções e avalie as lojas depois de receber.</p></div>
    {error && <p className="ps-alert ps-error" role="alert">{error}</p>}{notice && <p className="ps-alert" role="status">{notice}</p>}{loading && <p>Carregando pedidos...</p>}{!loading && orders.length > 0 && <div className="ps-updates" role="status"><strong>Atualizações dos seus pedidos</strong><span>{orders.filter(order => order.status === 'PAID').length} aguardando envio · {orders.filter(order => order.status === 'SHIPPED').length} em trânsito · {orders.filter(order => order.status === 'DELIVERED').length} entregues</span><button type="button" onClick={() => void load()}>Atualizar pedidos</button></div>}
    {!loading && orders.length === 0 && <section className="ps-card"><h2>Você ainda não tem pedidos</h2><p>Quando fizer uma compra, o acompanhamento aparecerá aqui.</p><button onClick={onBack}>Explorar produtos</button></section>}
    <div className="ps-grid">{orders.map(order => { const ret = returns.find(item => item.orderId === order.id); const review = reviews.find(item => item.orderId === order.id); return <article className="ps-card" key={order.id}><div className="ps-card-top"><div><small>PEDIDO {order.id.slice(0, 8)} · {new Date(order.createdAt).toLocaleDateString('pt-BR')}</small><h2>{order.seller.storeName}</h2></div><b>{status[order.status] || order.status}</b></div><p>{order.items.map(item => `${item.title} × ${item.quantity}`).join(', ')}</p><strong>{money(order.totalCents)}</strong><p className="ps-shipping-summary">Frete: {money(order.shippingCents)}{order.shippingMinDays ? ` · Prazo estimado: ${order.shippingMinDays} a ${order.shippingMaxDays} dias úteis após o envio` : ` · Prazo informado pela loja no envio`}</p><DeliveryProgress order={order}/>{(order.status === 'SHIPPED' || issues.some(issue => issue.orderId === order.id)) && <BuyerDeliveryIssue orderId={order.id} issue={issues.find(issue => issue.orderId === order.id)} onChanged={load}/>}
      {order.status === 'SHIPPED' && <button disabled={busy} onClick={() => void act(`/orders/${order.id}/confirm-delivery`)}>Confirmar recebimento</button>}
      {ret ? <div className="ps-note"><b>{returnLabels[ret.status] || ret.status}</b><p>Motivo: {reasonLabels[ret.reason] || ret.reason}</p>{ret.adminNote && <p>Resposta da equipe: {ret.adminNote}</p>}{ret.receivedAt && ret.status === 'APPROVED' && <p>Devolução conferida. Aguardando conclusão do estorno no Asaas.</p>}{ret.status === 'REFUNDED' && <p>{ret.refundAmountCents !== null ? 'Estorno concluído e conferido no Asaas.' : 'Estorno registrado pela equipe.'}</p>}</div> : ['PAID', 'SHIPPED', 'DELIVERED'].includes(order.status) && <form className="ps-form" onSubmit={event => submitReturn(event, order.id)}><h3>Solicitar devolução</h3><p>Para compras online, o arrependimento pode ser solicitado até 7 dias após o recebimento. O admin analisará a solicitação e o estorno será registrado após a conferência.</p><label>Motivo<select name="reason"><option value="WITHDRAWAL">Arrependimento</option><option value="DEFECT">Defeito</option><option value="OTHER">Outro motivo</option></select></label><label>Detalhes<textarea name="details" maxLength={1000} placeholder="Conte o que aconteceu" /></label><button disabled={busy}>Enviar solicitação</button></form>}
      {review ? <div className="ps-note"><b>Sua avaliação: {'★'.repeat(review.rating)}</b><p>{reviewLabels[review.status] || review.status}</p>{review.adminNote && <p>{review.adminNote}</p>}</div> : order.status === 'DELIVERED' && (!ret || ret.status === 'REJECTED') && <form className="ps-form" onSubmit={event => submitReview(event, order.id)}><h3>Avaliar vendedor</h3><label>Nota<select name="rating" defaultValue="5">{[5,4,3,2,1].map(value => <option key={value} value={value}>{value} estrela{value > 1 ? 's' : ''}</option>)}</select></label><label>Comentário<textarea name="comment" maxLength={1000} placeholder="Como foi a experiência com a loja?" /></label><button disabled={busy}>Enviar avaliação</button></form>}
    </article> })}</div></div></main>
}
