import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { ArrowRight, Camera, CheckCircle2, FileCheck2, ImagePlus, PackagePlus, Trash2 } from 'lucide-react'
import { savedToken } from './auth'
import './seller-listings.css'

type Photo = { id: string; purpose: 'PUBLIC' | 'PROOF'; url?: string; storageKey: string }
type WatchSpec = { category: string; movement: string; caseMaterial: string; strap: string; dial: string; diameterMm: number; glass: string; waterResistance: string; highlights: string[] }
type StrapSpec = { material: string; widthMm: number; color: string; finish: string }
type Listing = { id: string; kind: 'WATCH' | 'STRAP'; title: string; brand: string; description: string; priceCents: number; shippingCents: number; stock: number; condition: 'NEW' | 'USED'; status: string; rejectionReason: string | null; serialNumber: string | null; invoiceKey: string | null; hasPapers: boolean; originalityDeclared: boolean; watchSpec: WatchSpec | null; strapSpec: StrapSpec | null; photos: Photo[] }
type Form = { kind: 'WATCH' | 'STRAP'; title: string; brand: string; description: string; price: string; shipping: string; stock: string; condition: 'NEW' | 'USED'; serialNumber: string; invoiceKey: string; hasPapers: boolean; originalityDeclared: boolean; category: string; movement: string; caseMaterial: string; strap: string; dial: string; diameterMm: string; glass: string; waterResistance: string; highlights: string; material: string; widthMm: string; color: string; finish: string }
const emptyForm: Form = { kind: 'WATCH', title: '', brand: '', description: '', price: '', shipping: '0', stock: '1', condition: 'USED', serialNumber: '', invoiceKey: '', hasPapers: false, originalityDeclared: false, category: '', movement: '', caseMaterial: '', strap: '', dial: '', diameterMm: '', glass: '', waterResistance: '', highlights: '', material: '', widthMm: '', color: '', finish: '' }
const base = import.meta.env.PROD ? '/api' : import.meta.env.VITE_API_BASE_URL || '/api'
const money = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const statusLabel: Record<string, string> = { DRAFT: 'Rascunho', IN_REVIEW: 'Em análise', ACTIVE: 'Publicado', REJECTED: 'Ajustes necessários', SUSPENDED: 'Suspenso' }
async function request<T>(path: string, method = 'GET', body?: object): Promise<T> {
  let response: Response
  try { response = await fetch(`${base}${path}`, { method, headers: { Authorization: `Bearer ${savedToken() || ''}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(90_000) }) }
  catch (cause) { throw new Error(cause instanceof Error && cause.name === 'TimeoutError' ? 'A API demorou para responder. Tente novamente.' : 'Não foi possível conectar à API. Verifique sua conexão e tente novamente.') }
  const data = await response.json()
  if (!response.ok) { const error = data as { message?: string | string[] }; throw new Error(Array.isArray(error.message) ? error.message.join(' · ') : error.message || 'Não foi possível concluir a operação.') }
  return data as T
}
function fromListing(item: Listing): Form { return { kind: item.kind, title: item.title, brand: item.brand, description: item.description, price: String(item.priceCents / 100), shipping: String(item.shippingCents / 100), stock: String(item.stock), condition: item.condition, serialNumber: item.serialNumber || '', invoiceKey: item.invoiceKey || '', hasPapers: item.hasPapers, originalityDeclared: item.originalityDeclared, category: item.watchSpec?.category || '', movement: item.watchSpec?.movement || '', caseMaterial: item.watchSpec?.caseMaterial || '', strap: item.watchSpec?.strap || '', dial: item.watchSpec?.dial || '', diameterMm: String(item.watchSpec?.diameterMm || ''), glass: item.watchSpec?.glass || '', waterResistance: item.watchSpec?.waterResistance || '', highlights: item.watchSpec?.highlights.join(', ') || '', material: item.strapSpec?.material || '', widthMm: String(item.strapSpec?.widthMm || ''), color: item.strapSpec?.color || '', finish: item.strapSpec?.finish || '' } }
function cents(value: string) { const number = Number(value.replace(',', '.')); if (!Number.isFinite(number)) throw new Error('Informe um valor válido.'); return Math.round(number * 100) }

export default function SellerListingsManager({ userId, contactComplete, mode, onNew }: { userId: string; contactComplete: boolean; mode: 'list' | 'new'; onNew: () => void }) {
  const draftKey = `dialharbor:seller-draft:${userId}`
  const resumeKey = `dialharbor:seller-resume:${userId}`
  const [listings, setListings] = useState<Listing[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [form, setForm] = useState<Form>(() => {
    if (mode !== 'new') return { ...emptyForm }
    try { const saved = sessionStorage.getItem(draftKey); return saved ? { ...emptyForm, ...JSON.parse(saved) as Partial<Form> } : { ...emptyForm } }
    catch { return { ...emptyForm } }
  })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [filter, setFilter] = useState('ALL')
  const selected = listings.find(item => item.id === selectedId) || null
  const visibleListings = filter === 'ALL' ? listings : listings.filter(item => item.status === filter)
  const filters = [['ALL', 'Todos'], ['ACTIVE', 'Publicados'], ['IN_REVIEW', 'Em análise'], ['REJECTED', 'Ajustes'], ['DRAFT', 'Rascunhos'], ['SUSPENDED', 'Suspensos']] as const
  const editable = !selected || ['DRAFT', 'REJECTED', 'ACTIVE'].includes(selected.status)
  const photoEditable = !!selected && ['DRAFT', 'REJECTED'].includes(selected.status)
  const publicCount = selected?.photos.filter(photo => photo.purpose === 'PUBLIC').length || 0
  const proofCount = selected?.photos.filter(photo => photo.purpose === 'PROOF').length || 0
  const ready = contactComplete && publicCount >= 1 && proofCount >= 3 && !!selected?.originalityDeclared && (selected?.condition !== 'NEW' || !!selected.invoiceKey) && (selected?.kind !== 'WATCH' || !!selected.serialNumber)

  async function refresh(id = selectedId) {
    const items = await request<Listing[]>('/seller/listings')
    setListings(items)
    if (id && !items.some(item => item.id === id)) setSelectedId(null)
    setLoading(false)
  }
  useEffect(() => { void request<Listing[]>('/seller/listings').then(items => {
    setListings(items)
    if (mode === 'new') { const id = sessionStorage.getItem(resumeKey); const item = items.find(row => row.id === id && ['DRAFT', 'REJECTED'].includes(row.status)); if (item) { setSelectedId(item.id); setForm(fromListing(item)) } else sessionStorage.removeItem(resumeKey) }
    setLoading(false)
  }).catch(cause => { setError(cause instanceof Error ? cause.message : 'Erro ao carregar anúncios.'); setLoading(false) }) }, [])
  useEffect(() => { if (mode === 'new' && !selectedId && !loading) sessionStorage.setItem(draftKey, JSON.stringify(form)) }, [form, mode, selectedId, loading, draftKey])
  function choose(item: Listing) { setSelectedId(item.id); setForm(fromListing(item)); setError(''); setMessage('') }
  function field<K extends keyof Form>(key: K, value: Form[K]) { setForm(current => ({ ...current, [key]: value })) }
  function payload() {
    const common = { title: form.title.trim(), brand: form.brand.trim(), description: form.description.trim(), priceCents: cents(form.price), shippingCents: cents(form.shipping), stock: Number(form.stock), condition: form.condition, serialNumber: form.kind === 'WATCH' ? form.serialNumber.trim() : '', invoiceKey: form.invoiceKey.replace(/\s/g, ''), hasPapers: form.hasPapers, originalityDeclared: form.originalityDeclared }
    const spec = form.kind === 'WATCH' ? { watch: { category: form.category.trim(), movement: form.movement.trim(), caseMaterial: form.caseMaterial.trim(), strap: form.strap.trim(), dial: form.dial.trim(), diameterMm: Number(form.diameterMm), glass: form.glass.trim(), waterResistance: form.waterResistance.trim(), highlights: form.highlights.split(',').map(value => value.trim()).filter(Boolean) } } : { strap: { material: form.material.trim(), widthMm: Number(form.widthMm), color: form.color.trim(), finish: form.finish.trim() } }
    return { ...common, ...spec }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setMessage('')
    if (selected?.status === 'ACTIVE' && !window.confirm('Editar um anúncio publicado irá retirá-lo da vitrine até uma nova aprovação. Continuar?')) return
    setBusy(true)
    try {
      const data = payload()
      const saved = selected ? await request<Listing>(`/seller/listings/${selected.id}`, 'PATCH', data) : await request<Listing>('/seller/listings', 'POST', { kind: form.kind, ...data })
      await refresh(saved.id); setSelectedId(saved.id); setForm(fromListing(saved)); sessionStorage.removeItem(draftKey); if (mode === 'new') sessionStorage.setItem(resumeKey, saved.id); setMessage('Rascunho salvo no sistema. Agora envie as fotos e solicite a análise.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível salvar o anúncio.') }
    finally { setBusy(false) }
  }
  async function upload(event: ChangeEvent<HTMLInputElement>, purpose: 'PUBLIC' | 'PROOF') {
    const files = [...(event.target.files || [])]
    event.target.value = ''
    if (!selected || files.length === 0) return
    setError(''); setMessage(''); setBusy(true)
    let completed = 0
    try {
      const remaining = (purpose === 'PUBLIC' ? 8 - publicCount : 10 - proofCount)
      if (files.length > remaining) throw new Error(`Você pode adicionar mais ${remaining} ${remaining === 1 ? 'foto' : 'fotos'} nesta categoria.`)
      for (let index = 0; index < files.length; index++) {
        const file = files[index]
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size === 0 || file.size > 5 * 1024 * 1024) throw new Error(`${file.name}: use JPEG, PNG ou WebP de até 5 MB.`)
        setUploading(`Foto ${index + 1} de ${files.length}: preparando ${file.name}...`)
        const ticket = await request<{ uploadUrl: string; storageKey: string }>(`/seller/listings/${selected.id}/photos/upload-url`, 'POST', { purpose, contentType: file.type })
        setUploading(`Foto ${index + 1} de ${files.length}: enviando ${file.name}...`)
        let sent: Response
        try { sent = await fetch(ticket.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file, signal: AbortSignal.timeout(90_000) }) }
        catch (cause) { throw new Error(cause instanceof Error && cause.name === 'TimeoutError' ? `${file.name}: o envio demorou demais. Tente novamente.` : `${file.name}: não foi possível enviar ao Storage. Verifique a conexão e tente novamente.`) }
        if (!sent.ok) throw new Error(`Falha ao enviar ${file.name} ao Storage (${sent.status}).`)
        setUploading(`Foto ${index + 1} de ${files.length}: confirmando ${file.name}...`)
        await request(`/seller/listings/${selected.id}/photos`, 'POST', { storageKey: ticket.storageKey, purpose })
        completed++
        await refresh(selected.id)
      }
      setMessage(`${files.length} ${files.length === 1 ? 'foto enviada' : 'fotos enviadas'} como ${purpose === 'PUBLIC' ? 'pública(s), visível(is) após aprovação' : 'prova privada'}. Confira o contador no quadro correspondente.`)
    } catch (cause) { await refresh(selected.id).catch(() => undefined); setError(`${cause instanceof Error ? cause.message : 'Não foi possível enviar a foto.'}${completed ? ` ${completed} ${completed === 1 ? 'foto foi salva' : 'fotos foram salvas'}; tente novamente apenas as restantes.` : ''}`) }
    finally { setUploading(''); setBusy(false) }
  }
  async function removePhoto(photo: Photo) {
    if (!selected) return
    setBusy(true); setError('')
    try { await request(`/seller/listings/${selected.id}/photos/${photo.id}`, 'DELETE'); await refresh(selected.id); setMessage('Foto removida.') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível remover a foto.') }
    finally { setBusy(false) }
  }
  async function copyToPublic(photo: Photo) {
    if (!selected || !window.confirm('Esta imagem ficará visível para todos após a aprovação. Confira se não mostra número de série, documentos ou dados pessoais. Adicionar à vitrine?')) return
    setBusy(true); setError(''); setMessage('')
    try {
      await request(`/seller/listings/${selected.id}/photos/${photo.id}/copy-to-public`, 'POST')
      await refresh(selected.id)
      setMessage('Foto adicionada às fotos públicas. Envie o anúncio para análise para publicá-la na vitrine.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível adicionar a foto à vitrine.') }
    finally { setBusy(false) }
  }
  async function submit() {
    if (!selected) return
    setBusy(true); setError(''); setMessage('')
    try { await request(`/seller/listings/${selected.id}/submit`, 'POST'); await refresh(selected.id); sessionStorage.removeItem(resumeKey); setMessage('Anúncio enviado para análise da equipe DialHarbor.') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível enviar para análise.') }
    finally { setBusy(false) }
  }
  async function removeListing() {
    if (!selected || !window.confirm(`Excluir o rascunho “${selected.title}”?`)) return
    setBusy(true); setError('')
    try { await request(`/seller/listings/${selected.id}`, 'DELETE'); setSelectedId(null); setForm({ ...emptyForm }); sessionStorage.removeItem(resumeKey); sessionStorage.removeItem(draftKey); await refresh(null); setMessage('Rascunho excluído.') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível excluir o anúncio.') }
    finally { setBusy(false) }
  }
  return <section className="sl-manager" id="seller-listing-form"><div className="sl-heading"><div><span className="seller-kicker">{mode === 'list' ? 'SEUS PRODUTOS' : 'CADASTRO DE PRODUTO'}</span><h2>{mode === 'list' ? 'Anúncios da loja' : 'Novo produto'}</h2><p>{mode === 'list' ? 'Acompanhe o status dos anúncios e selecione um produto para editar ou revisar as fotos.' : 'Preencha os dados, salve o rascunho e envie fotos para solicitar a análise.'}</p></div>{mode === 'list' && <button onClick={onNew}><PackagePlus size={17}/> Novo anúncio</button>}</div>
    {error && <p className="seller-feedback seller-error" role="alert">{error}</p>}{message && <p className="seller-feedback" role="status">{message}</p>}
    {mode === 'list' && (loading ? <p>Carregando anúncios...</p> : <><div className="sl-summary"><div><span>Total cadastrado</span><strong>{listings.length}</strong></div><div><span>Publicados</span><strong>{listings.filter(item => item.status === 'ACTIVE').length}</strong></div><div><span>Em análise</span><strong>{listings.filter(item => item.status === 'IN_REVIEW').length}</strong></div><div><span>Precisam de ajustes</span><strong>{listings.filter(item => item.status === 'REJECTED').length}</strong></div></div><div className="sl-filters" role="group" aria-label="Filtrar produtos por situação">{filters.map(([value, label]) => <button key={value} type="button" className={filter === value ? 'active' : ''} aria-pressed={filter === value} onClick={() => { setFilter(value); setSelectedId(null) }}>{label} <span>{value === 'ALL' ? listings.length : listings.filter(item => item.status === value).length}</span></button>)}</div><div className="sl-list">{visibleListings.map(item => <button key={item.id} className={selectedId === item.id ? 'selected' : ''} onClick={() => choose(item)}><span className="sl-thumb">{item.photos.find(photo => photo.purpose === 'PUBLIC')?.url ? <img src={item.photos.find(photo => photo.purpose === 'PUBLIC')!.url} alt=""/> : <Camera size={22}/>}</span><span><strong>{item.brand} · {item.title}</strong><small>{item.kind === 'WATCH' ? 'Relógio' : 'Pulseira'} · {money(item.priceCents)} · {item.stock} em estoque</small>{item.status === 'REJECTED' && item.rejectionReason && <small className="sl-reason">Ajuste pedido pelo admin: {item.rejectionReason}</small>}{item.status === 'DRAFT' && <small>Complete as fotos e envie para análise.</small>}{item.status === 'ACTIVE' && <small>Visível na vitrine do marketplace.</small>}</span><em className={`sl-status sl-${item.status.toLowerCase()}`}>{statusLabel[item.status] || item.status}</em></button>)}{listings.length === 0 && <div className="sl-empty"><PackagePlus size={27}/><strong>Nenhum produto cadastrado</strong><p>Crie seu primeiro anúncio para enviar à análise.</p><button onClick={onNew}>Cadastrar produto</button></div>}{listings.length > 0 && visibleListings.length === 0 && <div className="sl-empty"><strong>Nenhum produto nesta situação</strong><p>Escolha outro filtro para ver seus anúncios.</p></div>}</div></>)}
    {(mode === 'new' || selected) && <div className="sl-editor"><div className="sl-editor-title"><div><span className="seller-kicker">{selected ? 'EDITAR ANÚNCIO' : 'NOVO RASCUNHO'}</span><h3>{selected ? selected.title : 'Conte sobre o produto'}</h3></div>{selected && <span className={`sl-status sl-${selected.status.toLowerCase()}`}>{statusLabel[selected.status] || selected.status}</span>}</div>
      {selected?.rejectionReason && <p className="seller-feedback seller-error">Ajuste solicitado: {selected.rejectionReason}</p>}
      {selected?.status === 'ACTIVE' && <p className="sl-note">Editar este produto o retira da vitrine e exige nova aprovação.</p>}
      {!editable && <p className="sl-note">Este anúncio está em análise ou suspenso. Aguarde a decisão da equipe DialHarbor.</p>}
      <form className="sl-form" onSubmit={save}><div className="sl-form-grid"><label>Tipo de produto<select value={form.kind} onChange={e => field('kind', e.target.value as Form['kind'])} disabled={!!selected || !editable}><option value="WATCH">Relógio</option><option value="STRAP">Pulseira</option></select></label><label>Condição<select value={form.condition} onChange={e => field('condition', e.target.value as Form['condition'])} disabled={!editable}><option value="USED">Usado</option><option value="NEW">Novo</option></select></label><label className="wide">Nome do produto<input required minLength={3} maxLength={120} value={form.title} onChange={e => field('title', e.target.value)} disabled={!editable} placeholder="Ex.: Seiko Presage Cocktail Time"/></label><label>Marca<input required maxLength={60} value={form.brand} onChange={e => field('brand', e.target.value)} disabled={!editable}/></label><label>Preço (R$)<input required type="number" min="0.01" step="0.01" value={form.price} onChange={e => field('price', e.target.value)} disabled={!editable}/></label><label>Frete (R$)<input required type="number" min="0" step="0.01" value={form.shipping} onChange={e => field('shipping', e.target.value)} disabled={!editable}/></label><label>Estoque<input required type="number" min="1" max="1000" value={form.stock} onChange={e => field('stock', e.target.value)} disabled={!editable}/></label><label className="wide">Descrição<textarea required maxLength={2000} rows={4} value={form.description} onChange={e => field('description', e.target.value)} disabled={!editable} placeholder="Estado, história, acessórios e detalhes importantes"/></label></div>
      <h4>{form.kind === 'WATCH' ? 'Ficha do relógio' : 'Ficha da pulseira'}</h4>{form.kind === 'WATCH' ? <div className="sl-form-grid">{([['category','Categoria'],['movement','Movimento'],['caseMaterial','Material da caixa'],['strap','Pulseira'],['dial','Mostrador'],['glass','Vidro'],['waterResistance','Resistência à água']] as const).map(([key,label]) => <label key={key}>{label}<input required value={form[key]} onChange={e => field(key,e.target.value)} disabled={!editable}/></label>)}<label>Diâmetro (mm)<input required type="number" min="10" max="80" value={form.diameterMm} onChange={e => field('diameterMm',e.target.value)} disabled={!editable}/></label><label className="wide">Destaques <small>Separe por vírgula; até 6</small><input value={form.highlights} onChange={e => field('highlights',e.target.value)} disabled={!editable} placeholder="Automático, caixa de aço, 40 mm"/></label></div> : <div className="sl-form-grid"><label>Material<input required value={form.material} onChange={e => field('material',e.target.value)} disabled={!editable}/></label><label>Largura (mm)<input required type="number" min="6" max="40" value={form.widthMm} onChange={e => field('widthMm',e.target.value)} disabled={!editable}/></label><label>Cor<input required value={form.color} onChange={e => field('color',e.target.value)} disabled={!editable}/></label><label>Acabamento<input required value={form.finish} onChange={e => field('finish',e.target.value)} disabled={!editable}/></label></div>}
      <h4>Autenticidade e documentos</h4><div className="sl-form-grid">{form.kind === 'WATCH' && <label>Número de série<input value={form.serialNumber} onChange={e => field('serialNumber',e.target.value)} disabled={!editable} maxLength={60} placeholder="Obrigatório para análise"/></label>}<label className={form.kind === 'STRAP' ? 'wide' : ''}>Chave da NF-e <small>44 dígitos; obrigatória para produto novo</small><input value={form.invoiceKey} onChange={e => field('invoiceKey',e.target.value)} disabled={!editable} inputMode="numeric" maxLength={44}/></label><label className="sl-check"><input type="checkbox" checked={form.hasPapers} onChange={e => field('hasPapers',e.target.checked)} disabled={!editable}/> Possui documentos ou papéis do produto</label><label className="sl-check"><input type="checkbox" checked={form.originalityDeclared} onChange={e => field('originalityDeclared',e.target.checked)} disabled={!editable}/> Declaro que o produto é original</label></div><div className="sl-form-actions"><button type="submit" disabled={busy || !editable}>{busy ? 'Salvando...' : selected ? 'Salvar alterações' : 'Criar rascunho'}</button>{selected && ['DRAFT','REJECTED'].includes(selected.status) && <button type="button" className="sl-danger" onClick={() => void removeListing()} disabled={busy}><Trash2 size={15}/> Excluir rascunho</button>}</div></form>
    </div>}
    {selected && <div className="sl-photos"><div className="sl-editor-title"><div><span className="seller-kicker">FOTOS DO PRODUTO</span><h3>Vitrine e comprovação</h3></div><ImagePlus size={23}/></div><p>Fotos públicas aparecem na vitrine. Fotos de prova ficam privadas e são vistas somente pela sua loja e pela equipe DialHarbor.</p>{error && <p className="seller-feedback seller-error" role="alert">{error}</p>}<div className="sl-photo-columns"><div><h4>Fotos públicas — aparecem para compradores <small>{publicCount}/8</small></h4><p>Somente as fotos deste quadro aparecem na galeria do produto.</p>{photoEditable && <label className="sl-upload">Adicionar fotos públicas<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e => void upload(e,'PUBLIC')} disabled={busy}/></label>}<div className="sl-photo-grid">{selected.photos.filter(photo => photo.purpose === 'PUBLIC').map(photo => <div key={photo.id}>{photo.url ? <img src={photo.url} alt="Foto pública do produto"/> : <Camera/>}{photoEditable && <button onClick={() => void removePhoto(photo)} disabled={busy} aria-label="Remover foto pública"><Trash2 size={15}/></button>}</div>)}</div></div><div><h4>Fotos de prova — privadas <small>{proofCount}/10</small></h4><p>São necessárias três: mostrador, fundo da caixa e peça inteira. Essas imagens não aparecem para compradores.</p>{photoEditable && <label className="sl-upload">Adicionar fotos de prova<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e => void upload(e,'PROOF')} disabled={busy}/></label>}<div className="sl-photo-grid">{selected.photos.filter(photo => photo.purpose === 'PROOF').map(photo => <div key={photo.id}>{photo.url ? <img src={photo.url} alt="Foto privada de prova"/> : <Camera/>}{photoEditable && <><button type="button" className="sl-publish-proof" onClick={() => void copyToPublic(photo)} disabled={busy || publicCount >= 8}>Adicionar à vitrine</button><button onClick={() => void removePhoto(photo)} disabled={busy} aria-label="Remover foto de prova"><Trash2 size={15}/></button></>}</div>)}</div></div></div>{uploading && <p className="sl-uploading" role="status">{uploading}</p>}<small>JPEG, PNG ou WebP. Até 5 MB por arquivo.</small></div>}
    {selected && photoEditable && <div className="sl-submit"><div><span className="seller-kicker">PRONTO PARA ANÁLISE?</span><h3>Confira antes de enviar</h3><ul><li className={contactComplete ? 'done' : ''}>Contato e endereço completos</li><li className={publicCount >= 1 ? 'done' : ''}>Ao menos 1 foto pública</li><li className={proofCount >= 3 ? 'done' : ''}>Ao menos 3 fotos de prova</li><li className={selected.originalityDeclared ? 'done' : ''}>Declaração de originalidade</li>{selected.kind === 'WATCH' && <li className={selected.serialNumber ? 'done' : ''}>Número de série</li>}{selected.condition === 'NEW' && <li className={selected.invoiceKey ? 'done' : ''}>Chave da NF-e</li>}</ul></div><button disabled={busy || !ready} onClick={() => void submit()}>Enviar para análise <ArrowRight size={17}/></button></div>}
    {selected?.status === 'IN_REVIEW' && <div className="sl-final"><FileCheck2 size={22}/><span>Este anúncio foi enviado e está aguardando a equipe DialHarbor.</span></div>}{selected?.status === 'ACTIVE' && <div className="sl-final"><CheckCircle2 size={22}/><span>Produto aprovado e publicado na vitrine.</span></div>}
  </section>
}
