import { useState, type FormEvent } from 'react'
import { postSaleRequest } from './postSale'
import './delivery-issues.css'

export type DeliveryIssue = {
  id: string
  orderId: string
  status: 'WAITING_SELLER' | 'WAITING_BUYER' | 'RESOLVED'
  createdAt: string
  updatedAt: string
  messages: { id: string; authorRole: 'CUSTOMER' | 'SELLER' | 'ADMIN'; body: string; createdAt: string }[]
  order: { id: string; status: string; trackingCode: string | null; items: { title: string }[]; buyer?: { name: string }; seller?: { storeName: string } }
}
const labels = { WAITING_SELLER: 'Aguardando loja', WAITING_BUYER: 'Aguardando comprador', RESOLVED: 'Encerrada' }
const actors = { CUSTOMER: 'Comprador', SELLER: 'Loja', ADMIN: 'Equipe DialHarbor' }

export function DeliveryIssueThread({ issue, role, onChanged }: { issue: DeliveryIssue; role: 'buyer' | 'seller' | 'admin'; onChanged: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const canReply = issue.status !== 'RESOLVED' || role === 'buyer'
  async function send(event: FormEvent<HTMLFormElement>, resolve = false) {
    event.preventDefault()
    const form = event.currentTarget
    const body = String(new FormData(form).get('body') || '').trim()
    setBusy(true); setError('')
    try {
      await postSaleRequest(`/${role}/delivery-issues/${issue.id}/${resolve ? 'resolve' : 'messages'}`, 'POST', { body })
      form.reset()
      await onChanged()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível enviar a mensagem.') }
    finally { setBusy(false) }
  }
  return <section className="di-thread" aria-label={`Ocorrência do pedido ${issue.orderId.slice(0, 8)}`}>
    <div className="di-head"><strong>Ocorrência de entrega</strong><span className={`di-status ${issue.status.toLowerCase()}`}>{labels[issue.status]}</span></div>
    <div className="di-messages">{issue.messages.map(message => <div className={`di-message ${message.authorRole.toLowerCase()}`} key={message.id}><div><b>{actors[message.authorRole]}</b><small>{new Date(message.createdAt).toLocaleString('pt-BR')}</small></div><p>{message.body}</p></div>)}</div>
    {error && <p className="di-error" role="alert">{error}</p>}
    {canReply && <form className="di-form" onSubmit={event => void send(event)}><label>{issue.status === 'RESOLVED' ? 'O problema continua? Reabra a ocorrência' : 'Responder'}<textarea name="body" required minLength={10} maxLength={1500} placeholder="Descreva a atualização para as outras partes"/></label><button disabled={busy}>Enviar mensagem</button></form>}
    {role === 'admin' && issue.status !== 'RESOLVED' && <form className="di-form di-resolve" onSubmit={event => void send(event, true)}><label>Conclusão da equipe<textarea name="body" required minLength={10} maxLength={1500} placeholder="Informe como o problema foi resolvido"/></label><button disabled={busy}>Registrar resolução e encerrar</button></form>}
  </section>
}

export function BuyerDeliveryIssue({ orderId, issue, onChanged }: { orderId: string; issue?: DeliveryIssue; onChanged: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function open(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const body = String(new FormData(form).get('body') || '').trim()
    setBusy(true); setError('')
    try { await postSaleRequest(`/buyer/delivery-issues/orders/${orderId}`, 'POST', { body }); form.reset(); await onChanged() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível abrir a ocorrência.') }
    finally { setBusy(false) }
  }
  if (issue) return <DeliveryIssueThread issue={issue} role="buyer" onChanged={onChanged}/>
  return <form className="di-open" onSubmit={event => void open(event)}><h3>Problema com a entrega?</h3><p>Abra uma ocorrência para a loja responder e a equipe DialHarbor acompanhar. Se quiser devolver o produto, use a solicitação de devolução abaixo.</p>{error && <p className="di-error" role="alert">{error}</p>}<label>O que aconteceu?<textarea name="body" required minLength={10} maxLength={1500} placeholder="Ex.: a previsão passou e o rastreio não foi atualizado"/></label><button disabled={busy}>Abrir ocorrência</button></form>
}
