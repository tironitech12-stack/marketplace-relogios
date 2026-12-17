import { useEffect, useState, type FormEvent } from 'react'
import { Boxes, CheckCircle2, ClipboardList, Clock3, LayoutDashboard, PackagePlus, Settings, Store, Truck, Wallet } from 'lucide-react'
import { savedToken, type User } from './auth'
import SellerListingsManager from './SellerListingsManager'
import SellerOperations, { type SellerTab } from './SellerOperations'
import './seller.css'

type Profile = { storeName: string; document: string; description: string; status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'; rejectionReason: string | null; phone: string | null; zipCode: string | null; street: string | null; streetNumber: string | null; complement: string | null; district: string | null; city: string | null; state: string | null }
const apiBase = import.meta.env.PROD ? '/api' : import.meta.env.VITE_API_BASE_URL || '/api'

async function sellerRequest<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const response = await fetch(`${apiBase}${path}`, { method, headers: { Authorization: `Bearer ${savedToken() || ''}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
  const data: unknown = await response.json()
  if (!response.ok) {
    const error = data as { message?: string | string[] }
    throw new Error(Array.isArray(error.message) ? error.message.join(' · ') : error.message || 'Não foi possível carregar os dados da loja.')
  }
  return data as T
}

export default function SellerDashboard({ user, onBack, onAccount }: { user: User; onBack: () => void; onAccount: () => void }) {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [tab, setTab] = useState<SellerTab>('painel')
  useEffect(() => {
    sellerRequest<Profile>('/sellers/me').then(async p => {
      setProfile(p)
    }).catch(cause => setError(cause instanceof Error ? cause.message : 'Erro ao carregar a loja.'))
  }, [])
  async function saveContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const value = (key: string) => String(fields.get(key) || '').trim()
    const body = { phone: value('phone').replace(/\D/g, ''), zipCode: value('zipCode').replace(/\D/g, ''), street: value('street'), streetNumber: value('streetNumber'), complement: value('complement'), district: value('district'), city: value('city'), state: value('state').toUpperCase() }
    setSaving(true); setError(''); setMessage('')
    try { setProfile(await sellerRequest<Profile>('/sellers/me/contact', 'PUT', body)); setMessage('Dados da loja salvos com sucesso.') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível salvar os dados.') }
    finally { setSaving(false) }
  }
  const complete = !!(profile?.phone && profile.zipCode && profile.street && profile.streetNumber && profile.district && profile.city && profile.state)
  const labels: Record<Profile['status'], string> = { PENDING: 'Aguardando aprovação', APPROVED: 'Loja aprovada', REJECTED: 'Revisão necessária', SUSPENDED: 'Loja suspensa' }
  const tabs: [SellerTab, string][] = [['painel','Painel'],['pedidos','Pedidos'],['produtos','Produtos'],['novo','Novo produto'],['entregas','Entregas'],['devolucoes','Devoluções'],['avaliacoes','Avaliações'],['financeiro','Financeiro'],['estoque','Estoque'],['configuracoes','Configurações']]
  const tabIcons = { painel: LayoutDashboard, pedidos: ClipboardList, produtos: Boxes, novo: PackagePlus, entregas: Truck, devolucoes: Truck, avaliacoes: CheckCircle2, financeiro: Wallet, estoque: Boxes, configuracoes: Settings }
  return <main className="seller-page so-shell">
    <aside className="so-sidebar"><div className="so-brand">DialHarbor <small>ÁREA DO VENDEDOR</small></div><div className="so-shop">{profile?.storeName || 'Minha loja'}<small>{user.name}</small></div><nav aria-label="Menu do vendedor">{(profile?.status === 'APPROVED' ? tabs : tabs.filter(([key]) => key === 'configuracoes')).map(([key,label]) => { const Icon = tabIcons[key]; return <button key={key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}><Icon size={17}/>{label}</button> })}</nav><button className="so-back" onClick={onBack}>← Ver vitrine</button></aside><div className="so-main">
    <div className="seller-heading"><div><span className="seller-kicker">DialHarbor / ÁREA DO VENDEDOR</span><h1>Painel da sua loja</h1><p>Olá, {user.name}. Acompanhe seus produtos, pedidos e entregas.</p></div><button className="seller-account" onClick={onAccount}>Minha conta</button></div>
    {error && <p className="seller-feedback seller-error" role="alert">{error}</p>}{message && <p className="seller-feedback" role="status">{message}</p>}
    {!profile ? <p className="seller-loading">Carregando dados da loja...</p> : <>
      <section className="seller-overview"><div className="seller-store-icon"><Store size={26}/></div><div><span>SUA LOJA</span><h2>{profile.storeName}</h2><p>{profile.description}</p></div><span className={`seller-status seller-status-${profile.status.toLowerCase()}`}>{profile.status === 'APPROVED' ? <CheckCircle2 size={16}/> : <Clock3 size={16}/>} {labels[profile.status]}</span></section>
      {profile.rejectionReason && <p className="seller-feedback seller-error">Motivo da revisão: {profile.rejectionReason}</p>}
      {profile.status === 'APPROVED' && !['produtos','novo','configuracoes'].includes(tab) && <SellerOperations tab={tab} />}
      {tab === 'configuracoes' && <><div className="seller-grid"><section className="seller-card"><span className="seller-kicker">PRÓXIMOS PASSOS</span><h2>Prepare sua loja</h2><ol><li className="done">Conta de vendedor criada</li><li className={complete ? 'done' : ''}>Preencher contato e endereço da loja</li><li className={profile.status === 'APPROVED' ? 'done' : ''}>Aguardar aprovação da equipe DialHarbor</li><li>Criar anúncio e enviar fotos para análise</li></ol><p>{profile.status === 'APPROVED' ? 'Sua loja pode publicar anúncios após a análise de cada produto.' : 'A equipe DialHarbor precisa aprovar sua loja antes da criação de anúncios.'}</p></section>
      <section className="seller-card"><span className="seller-kicker">IDENTIFICAÇÃO</span><h2>Dados da loja</h2><p>Documento cadastrado: {profile.document}</p><p>O contato completo é necessário para enviar anúncios à análise.</p></section></div>
      <section className="seller-card seller-contact"><span className="seller-kicker">CONTATO DA LOJA</span><h2>Telefone e endereço</h2><form onSubmit={saveContact} key={profile.storeName}><label>Telefone com DDD<input name="phone" defaultValue={profile.phone || ''} required inputMode="tel"/></label><label>CEP<input name="zipCode" defaultValue={profile.zipCode || ''} required inputMode="numeric"/></label><label className="wide">Rua / Avenida<input name="street" defaultValue={profile.street || ''} required/></label><label>Número<input name="streetNumber" defaultValue={profile.streetNumber || ''} required/></label><label>Complemento<input name="complement" defaultValue={profile.complement || ''}/></label><label>Bairro<input name="district" defaultValue={profile.district || ''} required/></label><label>Cidade<input name="city" defaultValue={profile.city || ''} required/></label><label>UF<input name="state" defaultValue={profile.state || ''} required maxLength={2}/></label><button className="seller-save" disabled={saving}>{saving ? 'Salvando...' : 'Salvar dados da loja'}</button></form></section>
      </>}
      {profile.status === 'APPROVED' && (tab === 'produtos' || tab === 'novo') ? <SellerListingsManager key={tab} userId={user.id} contactComplete={complete} mode={tab === 'novo' ? 'new' : 'list'} onNew={() => setTab('novo')} /> : profile.status !== 'APPROVED' && <section className="seller-card seller-listings"><span className="seller-kicker">CATÁLOGO</span><h2>Meus anúncios</h2><p>{profile.status === 'SUSPENDED' ? 'Sua loja está suspensa. Os anúncios ficam indisponíveis até a reativação.' : 'Os anúncios ficarão disponíveis quando sua loja for aprovada.'}</p></section>}
    </>}
  </div></main>
}
