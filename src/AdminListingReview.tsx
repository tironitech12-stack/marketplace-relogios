import { useEffect, useState } from 'react'
import { savedToken } from './auth'
import './admin-listing-review.css'

type Detail = {
  id: string
  title: string
  brand: string
  description: string
  condition: 'NEW' | 'USED'
  status: string
  priceCents: number
  stock: number
  serialNumber: string | null
  invoiceKey: string | null
  hasPapers: boolean
  originalityDeclared: boolean
  photos: { id: string; purpose: 'PUBLIC' | 'PROOF'; url?: string }[]
  seller: { storeName: string; document: string }
  watchSpec?: { movement: string; diameterMm: number } | null
}
const base = import.meta.env.PROD ? '/api' : import.meta.env.VITE_API_BASE_URL || '/api'

export default function AdminListingReview({ id, onClose, onResolved }: { id: string; onClose: () => void; onResolved: (message: string) => Promise<void> }) {
  const [detail, setDetail] = useState<Detail | null>(null)
  const [error, setError] = useState('')
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    setDetail(null); setError(''); setChecked(false)
    fetch(`${base}/admin/listings/${id}`, { headers: { Authorization: `Bearer ${savedToken() || ''}` }, signal: controller.signal })
      .then(async response => { if (!response.ok) throw new Error('Não foi possível carregar o anúncio para revisão.'); return response.json() as Promise<Detail> })
      .then(setDetail)
      .catch(cause => { if (cause.name !== 'AbortError') setError(cause.message) })
    return () => controller.abort()
  }, [id])

  async function decide(action: 'approve' | 'reject') {
    if (!detail || busy) return
    const reason = action === 'reject' ? window.prompt('Informe o motivo da rejeição:')?.trim() : undefined
    if (action === 'reject' && !reason) return
    if (action === 'approve' && !checked) return
    setBusy(true); setError('')
    try {
      const response = await fetch(`${base}/admin/listings/${id}/${action}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${savedToken() || ''}`, ...(reason ? { 'Content-Type': 'application/json' } : {}) },
        ...(reason ? { body: JSON.stringify({ reason }) } : {}),
      })
      if (!response.ok) { const body = await response.json(); throw new Error(Array.isArray(body.message) ? body.message.join(' · ') : body.message || 'Não foi possível concluir a revisão.') }
      await onResolved(action === 'approve' ? 'Anúncio aprovado e publicado.' : 'Anúncio devolvido ao vendedor com o motivo.')
      onClose()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível concluir a revisão.') }
    finally { setBusy(false) }
  }

  const publicPhotos = detail?.photos.filter(photo => photo.purpose === 'PUBLIC' && photo.url) ?? []
  const proofPhotos = detail?.photos.filter(photo => photo.purpose === 'PROOF' && photo.url) ?? []
  const canApprove = checked && publicPhotos.length >= 1 && proofPhotos.length >= 3

  return <section className="alr-panel" aria-label="Revisão do anúncio">
    <div className="alr-head"><h2>Revisar anúncio</h2><button onClick={onClose}>Fechar</button></div>
    {error && <p role="alert" className="alr-error">{error}</p>}
    {!detail ? <p>Carregando dados e fotos...</p> : <>
      <div className="alr-facts"><div><small>PRODUTO</small><strong>{detail.title}</strong><span>{detail.brand} · {detail.condition === 'NEW' ? 'Novo' : 'Usado'}</span></div><div><small>LOJA</small><strong>{detail.seller.storeName}</strong><span>Documento: {detail.seller.document}</span></div><div><small>VENDA</small><strong>{(detail.priceCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong><span>{detail.stock} em estoque</span></div></div>
      <p>{detail.description}</p>
      <div className="alr-facts"><div><small>NÚMERO DE SÉRIE</small><strong>{detail.serialNumber || 'Não informado'}</strong></div><div><small>NF-e / PAPÉIS</small><span>{detail.invoiceKey || (detail.hasPapers ? 'Papéis declarados' : 'Sem comprovante informado')}</span></div><div><small>DECLARAÇÃO</small><span>{detail.originalityDeclared ? 'Originalidade declarada' : 'Não declarada'}</span></div></div>
      {detail.watchSpec && <p>Movimento: {detail.watchSpec.movement} · Diâmetro: {detail.watchSpec.diameterMm} mm</p>}
      <div className="alr-photo-columns">{(['PUBLIC', 'PROOF'] as const).map(purpose => <div key={purpose}><h3>{purpose === 'PUBLIC' ? 'Fotos públicas' : 'Fotos privadas de prova'}</h3><div className="alr-photos">{detail.photos.filter(photo => photo.purpose === purpose).map(photo => photo.url ? <a key={photo.id} href={photo.url} target="_blank" rel="noopener noreferrer" aria-label="Abrir foto em tamanho completo"><img src={photo.url} alt={purpose === 'PUBLIC' ? 'Foto pública do produto' : 'Foto privada para comprovação'}/></a> : <span key={photo.id}>Foto indisponível</span>)}</div></div>)}</div>
      {detail.status === 'IN_REVIEW' && <>{(publicPhotos.length < 1 || proofPhotos.length < 3) && <p role="alert" className="alr-error">As fotos necessárias estão indisponíveis. Confira o Storage antes de aprovar.</p>}<label className="alr-check"><input type="checkbox" checked={checked} onChange={event => setChecked(event.target.checked)}/> Conferi o anúncio, o número de série e as fotos de prova.</label><div className="alr-actions"><button disabled={busy || !canApprove} onClick={() => void decide('approve')}>Aprovar e publicar</button><button className="alr-reject" disabled={busy} onClick={() => void decide('reject')}>Rejeitar com motivo</button></div></>}
    </>}
  </section>
}
