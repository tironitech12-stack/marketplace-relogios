import { useEffect, useState, type FormEvent } from 'react'
import { postSaleRequest, reasonLabels, returnLabels, reviewLabels, type ReturnRequest, type SellerReview } from './postSale'
import './post-sale.css'

type Order = { id: string; status: string; createdAt: string; deliveredAt: string | null; trackingCode: string | null; totalCents: number; returnStatus: string | null; reviewStatus: string | null; seller: { storeName: string }; items: { title: string; quantity: number }[] }
const money = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const status: Record<string, string> = { PENDING_PAYMENT: 'Aguardando pagamento', PAID: 'Pago', SHIPPED: 'Enviado', DELIVERED: 'Entregue', CANCELLED: 'Cancelado' }

export default function CustomerOrders({ onBack }: { onBack: () => void }) {
  const [orders, setOrders] = useState<Order[]>([])
  const [returns, setReturns] = useState<ReturnRequest[]>([])
  const [reviews, setReviews] = useState<SellerReview[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  async function load() {
    setLoading(true); setError('')
    try { const [o, r, v] = await Promise.all([postSaleRequest<Order[]>('/orders'), postSaleRequest<ReturnRequest[]>('/buyer/returns'), postSaleRequest<SellerReview[]>('/buyer/reviews')]); setOrders(o); setReturns(r); setReviews(v) }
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
    {error && <p className="ps-alert ps-error" role="alert">{error}</p>}{notice && <p className="ps-alert" role="status">{notice}</p>}{loading && <p>Carregando pedidos...</p>}
    {!loading && orders.length === 0 && <section className="ps-card"><h2>Você ainda não tem pedidos</h2><p>Quando fizer uma compra, o acompanhamento aparecerá aqui.</p><button onClick={onBack}>Explorar produtos</button></section>}
    <div className="ps-grid">{orders.map(order => { const ret = returns.find(item => item.orderId === order.id); const review = reviews.find(item => item.orderId === order.id); return <article className="ps-card" key={order.id}><div className="ps-card-top"><div><small>PEDIDO {order.id.slice(0, 8)} · {new Date(order.createdAt).toLocaleDateString('pt-BR')}</small><h2>{order.seller.storeName}</h2></div><b>{status[order.status] || order.status}</b></div><p>{order.items.map(item => `${item.title} × ${item.quantity}`).join(', ')}</p><strong>{money(order.totalCents)}</strong>{order.trackingCode && <p>Rastreio: {order.trackingCode}</p>}
      {order.status === 'SHIPPED' && <button disabled={busy} onClick={() => void act(`/orders/${order.id}/confirm-delivery`)}>Confirmar recebimento</button>}
      {ret ? <div className="ps-note"><b>{returnLabels[ret.status] || ret.status}</b><p>Motivo: {reasonLabels[ret.reason] || ret.reason}</p>{ret.adminNote && <p>Resposta da equipe: {ret.adminNote}</p>}{ret.status === 'REFUNDED' && <p>Estorno registrado pela equipe.</p>}</div> : ['PAID', 'SHIPPED', 'DELIVERED'].includes(order.status) && <form className="ps-form" onSubmit={event => submitReturn(event, order.id)}><h3>Solicitar devolução</h3><p>Para compras online, o arrependimento pode ser solicitado até 7 dias após o recebimento. O admin analisará a solicitação e o estorno será registrado após a conferência.</p><label>Motivo<select name="reason"><option value="WITHDRAWAL">Arrependimento</option><option value="DEFECT">Defeito</option><option value="OTHER">Outro motivo</option></select></label><label>Detalhes<textarea name="details" maxLength={1000} placeholder="Conte o que aconteceu" /></label><button disabled={busy}>Enviar solicitação</button></form>}
      {review ? <div className="ps-note"><b>Sua avaliação: {'★'.repeat(review.rating)}</b><p>{reviewLabels[review.status] || review.status}</p>{review.adminNote && <p>{review.adminNote}</p>}</div> : order.status === 'DELIVERED' && (!ret || ret.status === 'REJECTED') && <form className="ps-form" onSubmit={event => submitReview(event, order.id)}><h3>Avaliar vendedor</h3><label>Nota<select name="rating" defaultValue="5">{[5,4,3,2,1].map(value => <option key={value} value={value}>{value} estrela{value > 1 ? 's' : ''}</option>)}</select></label><label>Comentário<textarea name="comment" maxLength={1000} placeholder="Como foi a experiência com a loja?" /></label><button disabled={busy}>Enviar avaliação</button></form>}
    </article> })}</div></div></main>
}
