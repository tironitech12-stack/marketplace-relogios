import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, ChevronDown, Heart, Minus, Plus, ShieldCheck, Truck } from 'lucide-react'
import CatalogMedia from './CatalogMedia'
import { money, watchDetails, type Watch } from './data'
import { postSaleRequest, type SellerReview } from './postSale'

const views = [
  { label: 'Visão frontal', className: 'view-front' },
  { label: 'Em perspectiva', className: 'view-angle' },
  { label: 'Detalhes do mostrador', className: 'view-detail' },
] as const

export default function ProductPage({ watch, favorite, onFavorite, onAdd, onBack, onOpenProduct, related }: {
  watch: Watch
  favorite: boolean
  onFavorite: (id: string | number) => void
  onAdd: (watch: Watch, quantity: number) => void
  onBack: () => void
  onOpenProduct: (watch: Watch) => void
  related: Watch[]
}) {
  const [view, setView] = useState(0)
  const [quantity, setQuantity] = useState(1)
  const [openInfo, setOpenInfo] = useState<'details' | 'delivery' | null>('details')
  const [sellerRating, setSellerRating] = useState<{ count: number; average: number | null; reviews: SellerReview[] } | null>(null)
  useEffect(() => { setView(0); setQuantity(1); setOpenInfo('details') }, [watch.id])
  useEffect(() => { setSellerRating(null); if (!watch.sellerId) return; let active = true; postSaleRequest<{ count: number; average: number | null; reviews: SellerReview[] }>(`/sellers/${watch.sellerId}/reviews`).then(result => { if (active) setSellerRating(result) }).catch(() => {}); return () => { active = false } }, [watch.sellerId])
  const details = watch.details ?? watchDetails[Number(watch.id)]
  const visibleViews = views.slice(0, Math.max(1, Math.min(3, watch.photos?.length ?? 1)))
  return <div className="detail-page">
    <div className="detail-breadcrumb"><button onClick={onBack}><ArrowLeft size={16}/> Voltar à coleção</button><span>DialHarbor <b>/</b> {watch.collection} <b>/</b> {watch.name}</span></div>
    <section className="detail-main" aria-label={`Detalhes de ${watch.name}`}>
      <div className="detail-gallery">
        <div className={`detail-gallery-main art-${watch.tone}`}>
          <div className="detail-gallery-grid" aria-hidden="true"/><span className="detail-gallery-label">DialHarbor / {watch.collection.toUpperCase()}</span>
          <AnimatePresence mode="wait"><motion.div key={`${watch.id}-${view}`} className={`detail-gallery-watch ${views[view].className}`} initial={{ opacity: 0, scale: .86, rotate: -12 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: 1.08, rotate: 10 }} transition={{ duration: .5 }}><CatalogMedia product={watch} index={view}/></motion.div></AnimatePresence>
          <span className="detail-view-count">0{view + 1} / 0{visibleViews.length}</span>
        </div>
        <div className="detail-views" role="group" aria-label="Fotos do relógio">{visibleViews.map((item, index) => <button key={item.label} className={`detail-view art-${watch.tone} ${view === index ? 'active' : ''}`} onClick={() => setView(index)} aria-label={`Foto ${index + 1}`} aria-pressed={view === index}><div className={item.className}><CatalogMedia product={watch} index={index}/></div><span>0{index + 1} / FOTO</span></button>)}</div>
      </div>
      <div className="detail-content"><div className="detail-content-top"><p className="eyebrow dark"><span className="eyebrow-line"/> {watch.collection}</p><button className={`detail-favorite ${favorite ? 'active' : ''}`} onClick={() => onFavorite(watch.id)} aria-label={favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}><Heart size={20} fill={favorite ? 'currentColor' : 'none'}/></button></div><p className="detail-category">{watch.category.toUpperCase()} <span>·</span> {watch.condition === 'USED' ? 'USADO' : 'NOVO'}</p><h1>{watch.name}<span>.</span></h1><p className="detail-lead">{watch.description}</p><p className="detail-story">{details.story}</p><div className="detail-highlights">{details.highlights.map(highlight => <span key={highlight}><Check size={14}/>{highlight}</span>)}</div><div className="detail-price"><strong>{money(watch.price)}</strong><span>Anúncio de {watch.collection}. Frete: {money(watch.shipping ?? 0)}.</span></div><div className="detail-purchase"><div className="detail-quantity" aria-label="Quantidade"><button aria-label="Diminuir quantidade" disabled={quantity <= 1} onClick={() => setQuantity(value => Math.max(1, value - 1))}><Minus size={15}/></button><span>{quantity}</span><button aria-label="Aumentar quantidade" onClick={() => setQuantity(value => value + 1)}><Plus size={15}/></button></div><button className="detail-add" onClick={() => onAdd(watch, quantity)}>Adicionar à sacola <ArrowRight size={19}/></button></div><div className="detail-assurance"><div><Truck size={19}/><span>Entrega para todo o Brasil</span></div><div><ShieldCheck size={19}/><span>Compra segura após integração do checkout</span></div></div><div className="detail-accordions"><div><button aria-expanded={openInfo === 'details'} onClick={() => setOpenInfo(openInfo === 'details' ? null : 'details')}>Especificações <ChevronDown size={17}/></button>{openInfo === 'details' && <dl><div><dt>Movimento</dt><dd>{details.movement}</dd></div><div><dt>Caixa</dt><dd>{details.caseMaterial}</dd></div><div><dt>Diâmetro</dt><dd>{details.diameter}</dd></div><div><dt>Pulseira</dt><dd>{details.strap}</dd></div><div><dt>Mostrador</dt><dd>{details.dial}</dd></div><div><dt>Vidro</dt><dd>{details.glass}</dd></div><div><dt>Resistência à água</dt><dd>{details.waterResistance}</dd></div></dl>}</div><div><button aria-expanded={openInfo === 'delivery'} onClick={() => setOpenInfo(openInfo === 'delivery' ? null : 'delivery')}>Entrega e disponibilidade <ChevronDown size={17}/></button>{openInfo === 'delivery' && <p>Estoque disponível: {watch.stock ?? 0}. Frete informado: {money(watch.shipping ?? 0)}. O prazo será confirmado antes da compra.</p>}</div></div></div>
    </section>
    {watch.sellerId && <section className="detail-editorial"><span>AVALIAÇÕES DA LOJA</span><h2>{watch.collection}</h2><p>{sellerRating ? sellerRating.count ? `${sellerRating.average} de 5 estrelas · ${sellerRating.count} avaliação(ões) de compradores` : 'Esta loja ainda não recebeu avaliações publicadas.' : 'Carregando avaliações...'}</p>{sellerRating?.reviews.slice(0, 3).map(review => <p key={review.id}>{'★'.repeat(review.rating)} {review.comment || 'Avaliação sem comentário.'}</p>)}</section>}
    <section className="detail-related"><div className="detail-related-heading"><div><p className="eyebrow dark"><span className="eyebrow-line"/> Continue explorando</p><h2>Talvez seja o seu <em>próximo DialHarbor.</em></h2></div><button onClick={onBack}>Ver toda a coleção <ArrowRight size={17}/></button></div><div className="detail-related-grid">{related.map(item => <button className="detail-related-card" key={item.id} onClick={() => onOpenProduct(item)}><div className={`detail-related-art art-${item.tone}`}><CatalogMedia product={item}/></div><span>{item.collection}</span><div><strong>{item.name}</strong><b>{money(item.price)}</b></div></button>)}</div></section>
  </div>
}
