import { useEffect, useState } from 'react'
import { postSaleRequest, reasonLabels, returnLabels, reviewLabels, type ReturnRequest, type SellerReview } from './postSale'

export default function AdminPostSale({ tab }: { tab: 'returns' | 'reviews' }) {
  const [returns, setReturns] = useState<ReturnRequest[]>([])
  const [reviews, setReviews] = useState<SellerReview[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  async function load() {
    setLoading(true); setError('')
    try { if (tab === 'returns') setReturns(await postSaleRequest('/admin/returns')); else setReviews(await postSaleRequest('/admin/reviews')) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível carregar os dados.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [tab])
  async function act(path: string, body?: object) {
    setBusy(true); setError(''); setNotice('')
    try { await postSaleRequest(path, 'POST', body); setNotice('Decisão registrada.'); await load() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível salvar.') }
    finally { setBusy(false) }
  }
  function decide(path: string, promptText: string, required = false) {
    const note = window.prompt(promptText)
    if (note === null || (required && !note.trim())) return
    void act(path, { note: note.trim() })
  }
  return <div className="ac-list">{error && <p className="ac-alert error" role="alert">{error}</p>}{notice && <p className="ac-alert" role="status">{notice}</p>}{loading && <p>Carregando...</p>}
    {tab === 'returns' && !loading && <><p>Após aprovar, confira o recebimento da peça (ou registre que ela não foi enviada). Faça o estorno no Asaas e registre aqui somente quando ele estiver concluído. O sistema confere o valor na API do Asaas.</p>{returns.map(item => <article className="ac-card" key={item.id}><div className="ac-rowhead"><div><small>PEDIDO {item.orderId.slice(0, 8)} · {new Date(item.requestedAt).toLocaleDateString('pt-BR')}</small><h2>{item.order?.seller?.storeName} · {item.order?.buyer?.name}</h2></div><span className="ac-status">{returnLabels[item.status] || item.status}</span></div><p>{item.order?.items.map(i => i.title).join(', ')}</p><p>Valor do pedido: {((item.order?.totalCents || 0) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p><p>Motivo: {reasonLabels[item.reason] || item.reason} {item.details && `· ${item.details}`}</p><p>Comprador: {item.order?.buyer?.email}</p><p>Pagamento Asaas: {item.order?.paymentSession?.asaasPaymentId || 'Não informado'}</p>{item.adminNote && <p>Nota da equipe: {item.adminNote}</p>}{item.receivedAt && <p>Devolução conferida em {new Date(item.receivedAt).toLocaleString('pt-BR')}{item.receivedNote ? ` · ${item.receivedNote}` : ''}</p>}{item.refundReference && <p>Referência informada: {item.refundReference}{item.refundAmountCents !== null ? ` · valor conferido: ${(item.refundAmountCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}` : ''}</p>}<div className="ac-actions">{item.status === 'REQUESTED' && <><button disabled={busy} onClick={() => decide(`/admin/returns/${item.id}/approve`, 'Orientações para a devolução (opcional):')}>Aprovar</button><button className="danger" disabled={busy} onClick={() => decide(`/admin/returns/${item.id}/reject`, 'Motivo da recusa:', true)}>Recusar</button></>}{item.status === 'APPROVED' && !item.receivedAt && <button disabled={busy} onClick={() => decide(`/admin/returns/${item.id}/received`, 'Como a devolução foi conferida? Informe o recebimento ou que o pedido não foi enviado.', true)}>Confirmar conferência</button>}{item.status === 'APPROVED' && item.receivedAt && <button disabled={busy} onClick={() => { const reference = window.prompt('Informe a referência do estorno concluído no Asaas (mínimo 4 caracteres):')?.trim(); if (reference) void act(`/admin/returns/${item.id}/refund-recorded`, { refundReference: reference }) }}>Conferir estorno no Asaas</button>}</div></article>)}{returns.length === 0 && <p>Nenhuma devolução solicitada.</p>}</>}
    {tab === 'reviews' && !loading && <>{reviews.map(item => <article className="ac-card" key={item.id}><div className="ac-rowhead"><div><small>PEDIDO {item.orderId.slice(0, 8)}</small><h2>{item.seller?.storeName} · {'★'.repeat(item.rating)}</h2></div><span>{reviewLabels[item.status] || item.status}</span></div><p>Comprador: {item.buyer?.name}</p><p>{item.comment || 'Sem comentário.'}</p>{item.adminNote && <p>Nota da moderação: {item.adminNote}</p>}{item.status === 'PENDING' && <div className="ac-actions"><button disabled={busy} onClick={() => void act(`/admin/reviews/${item.id}/publish`)}>Publicar</button><button className="danger" disabled={busy} onClick={() => decide(`/admin/reviews/${item.id}/reject`, 'Motivo para não publicar:', true)}>Não publicar</button></div>}</article>)}{reviews.length === 0 && <p>Nenhuma avaliação recebida.</p>}</>}
  </div>
}
