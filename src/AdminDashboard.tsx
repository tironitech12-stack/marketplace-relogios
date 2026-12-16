import { useEffect, useState } from 'react'
import { ArrowLeft, CheckCircle2, ShieldCheck, XCircle } from 'lucide-react'
import { savedToken, type User } from './auth'
import './admin.css'

type Seller = { id: string; storeName: string; document: string; description: string; status: string; phone: string | null; zipCode: string | null; street: string | null; streetNumber: string | null; district: string | null; city: string | null; state: string | null; user: { name: string; email: string } }
const base = import.meta.env.PROD ? '/api' : import.meta.env.VITE_API_BASE_URL || '/api'

async function adminRequest<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const response = await fetch(`${base}${path}`, { method, headers: { Authorization: `Bearer ${savedToken() || ''}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
  const data: unknown = await response.json()
  if (!response.ok) {
    const error = data as { message?: string | string[] }
    throw new Error(Array.isArray(error.message) ? error.message.join(' · ') : error.message || 'Não foi possível concluir a revisão.')
  }
  return data as T
}

export default function AdminDashboard({ user, onBack, onAccount }: { user: User; onBack: () => void; onAccount: () => void }) {
  const [sellers, setSellers] = useState<Seller[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [reason, setReason] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const load = () => adminRequest<Seller[]>('/admin/sellers?status=PENDING').then(setSellers).catch(cause => setError(cause instanceof Error ? cause.message : 'Falha ao carregar vendedores.')).finally(() => setLoading(false))
  useEffect(() => { void load() }, [])
  async function decide(seller: Seller, action: 'approve' | 'reject') {
    if (action === 'reject' && !reason[seller.id]?.trim()) { setError('Informe o motivo da rejeição.'); return }
    setBusy(seller.id); setError(''); setMessage('')
    try {
      await adminRequest(`/admin/sellers/${seller.id}/${action}`, 'POST', action === 'reject' ? { reason: reason[seller.id].trim() } : undefined)
      setSellers(items => items.filter(item => item.id !== seller.id))
      setMessage(action === 'approve' ? `Loja ${seller.storeName} aprovada.` : `Loja ${seller.storeName} rejeitada.`)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível salvar a decisão.') }
    finally { setBusy(null) }
  }
  return <main className="admin-page">
    <button className="admin-back" onClick={onBack}><ArrowLeft size={16}/> Voltar à vitrine</button>
    <div className="admin-heading"><div><span className="admin-kicker">AUREL / ADMINISTRAÇÃO</span><h1>Revisão de lojas.</h1><p>Olá, {user.name}. Confira os dados antes de decidir sobre cada solicitação.</p></div><button onClick={onAccount}>Minha conta</button></div>
    <div className="admin-summary"><ShieldCheck size={23}/><div><strong>{sellers.length} {sellers.length === 1 ? 'loja aguardando' : 'lojas aguardando'} revisão</strong><span>Somente administradores podem aprovar vendedores.</span></div></div>
    {error && <p className="admin-alert admin-error" role="alert">{error}</p>}{message && <p className="admin-alert" role="status">{message}</p>}
    {loading ? <p>Carregando solicitações...</p> : sellers.length === 0 ? <div className="admin-empty"><CheckCircle2 size={25}/><h2>Nenhuma loja pendente.</h2><p>Novos cadastros aparecerão aqui.</p></div> : sellers.map(seller => <article className="admin-card" key={seller.id}>
      <div className="admin-card-head"><div><span className="admin-kicker">CADASTRO DE VENDEDOR</span><h2>{seller.storeName}</h2><p>{seller.description}</p></div><span className="admin-badge">Pendente</span></div>
      <dl><div><dt>Responsável</dt><dd>{seller.user.name}</dd></div><div><dt>E-mail</dt><dd>{seller.user.email}</dd></div><div><dt>CPF ou CNPJ</dt><dd>{seller.document}</dd></div><div><dt>Telefone</dt><dd>{seller.phone || 'Não informado'}</dd></div><div><dt>Endereço</dt><dd>{[seller.street, seller.streetNumber, seller.district, seller.city, seller.state, seller.zipCode].filter(Boolean).join(', ') || 'Não informado'}</dd></div></dl>
      <div className="admin-actions"><button className="admin-approve" disabled={busy === seller.id} onClick={() => void decide(seller, 'approve')}><CheckCircle2 size={17}/> Aprovar loja</button><label>Motivo para rejeição<input value={reason[seller.id] || ''} onChange={event => setReason(values => ({ ...values, [seller.id]: event.target.value }))} placeholder="Informe o motivo"/></label><button className="admin-reject" disabled={busy === seller.id} onClick={() => void decide(seller, 'reject')}><XCircle size={17}/> Rejeitar</button></div>
    </article>)}
  </main>
}
