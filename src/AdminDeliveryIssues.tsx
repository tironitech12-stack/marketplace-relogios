import { useEffect, useState } from 'react'
import { postSaleRequest } from './postSale'
import { DeliveryIssueThread, type DeliveryIssue } from './DeliveryIssues'

export default function AdminDeliveryIssues() {
  const [issues, setIssues] = useState<DeliveryIssue[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  async function load() {
    setLoading(true); setError('')
    try { setIssues(await postSaleRequest('/admin/delivery-issues')) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível carregar as ocorrências.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [])
  return <section className="ac-card"><div className="ac-rowhead"><div><small>ATENDIMENTO</small><h2>Ocorrências de entrega</h2></div><button onClick={() => void load()}>Atualizar ocorrências</button></div><p>Acompanhe a conversa entre comprador e loja e registre uma conclusão antes de encerrar.</p>{error && <p className="ac-alert error" role="alert">{error}</p>}{loading && <p>Carregando ocorrências...</p>}{!loading && issues.length === 0 && <p>Não há ocorrências de entrega.</p>}{issues.map(issue => <article key={issue.id}><h3>Pedido {issue.orderId.slice(0, 8)} · {issue.order.seller?.storeName}</h3><p>Comprador: {issue.order.buyer?.name} · {issue.order.items.map(item => item.title).join(', ')}</p><DeliveryIssueThread issue={issue} role="admin" onChanged={load}/></article>)}</section>
}
