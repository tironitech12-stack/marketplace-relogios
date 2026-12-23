import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, CreditCard, FileText, LockKeyhole, MapPin, QrCode, ShieldCheck, Truck } from 'lucide-react'
import { cartRequest, type Cart } from './buyerCart'
import { savedToken, type User } from './auth'
import './checkout.css'

type PaymentMethod = 'PIX' | 'CREDIT_CARD' | 'BOLETO'
type ShippingQuote = { available: boolean; shippingCents: number | null; groups: { sellerId: string; storeName: string; available: boolean; shippingCents: number | null; minDays: number | null; maxDays: number | null; mode: 'LEGACY' | 'ZONE' }[] }
type PixCode = { encodedImage: string; payload: string; expirationDate: string | null; status: string; amountCents: number }
type Delivery = { recipientName: string; phone: string; zipCode: string; street: string; streetNumber: string; complement: string; district: string; city: string; state: string }
const emptyDelivery: Delivery = { recipientName: '', phone: '', zipCode: '', street: '', streetNumber: '', complement: '', district: '', city: '', state: '' }
const brl = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export default function CheckoutPage({ user, initialCart, onBack, onCartRefresh }: { user: User; initialCart: Cart | null; onBack: () => void; onCartRefresh: (cart: Cart) => void }) {
  const storageKey = `dialharbor:checkout-delivery:${user.id}`
  const [cart, setCart] = useState<Cart | null>(initialCart)
  const [quote, setQuote] = useState<ShippingQuote | null>(null)
  const [quoteLoading, setQuoteLoading] = useState(false)
  const [delivery, setDelivery] = useState<Delivery>(() => {
    try { return { ...emptyDelivery, ...JSON.parse(sessionStorage.getItem(storageKey) || '{}') as Partial<Delivery> } }
    catch { return { ...emptyDelivery } }
  })
  const [method, setMethod] = useState<PaymentMethod>('PIX')
  const [document, setDocument] = useState('')
  const [paymentsReady, setPaymentsReady] = useState(false)
  const [pix, setPix] = useState<PixCode | null>(null)
  const [pixSessionId, setPixSessionId] = useState<string | null>(null)
  const [paymentConfirmed, setPaymentConfirmed] = useState(false)
  const [pixNotice, setPixNotice] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => { let alive = true; void cartRequest().then(fresh => { if (alive) { setCart(fresh); onCartRefresh(fresh) } }).catch(cause => { if (alive) setError(cause instanceof Error ? cause.message : 'Não foi possível conferir a sacola.') }).finally(() => { if (alive) setLoading(false) }); return () => { alive = false } }, [])
  useEffect(() => { let alive = true; void fetch('/api/payments/capabilities').then(response => response.json()).then(data => { if (alive) setPaymentsReady(data.enabled === true) }).catch(() => {}); return () => { alive = false } }, [])
  useEffect(() => { if (!pixSessionId || paymentConfirmed) return; const timer = window.setInterval(async () => { try { const response = await fetch(`/api/payments/sessions/${pixSessionId}/status`, { headers: { Authorization: `Bearer ${savedToken() || ''}` } }); if (!response.ok) return; const data = await response.json(); if (data.status === 'PAID') { setPaymentConfirmed(true); sessionStorage.removeItem(`dialharbor:pix-session:${user.id}`) } } catch { /* A próxima verificação tentará novamente. */ } }, 8000); return () => window.clearInterval(timer) }, [pixSessionId, paymentConfirmed, user.id])
  async function loadPix(id: string) {
    try { const response = await fetch(`/api/payments/sessions/${id}/pix`, { headers: { Authorization: `Bearer ${savedToken() || ''}` } }); const data = await response.json(); if (!response.ok) throw new Error(data.message || 'QR Code indisponível'); setPix(data as PixCode); setPixNotice('') }
    catch { setPixNotice('O Pix foi criado, mas o QR Code não pôde ser carregado. Abra a página segura do Asaas ou atualize esta tela.') }
  }
  async function cancelPix() {
    if (!pixSessionId || submitting) return
    setSubmitting(true); setError('')
    try {
      const response = await fetch(`/api/payments/sessions/${pixSessionId}/pix`, { method: 'DELETE', headers: { Authorization: `Bearer ${savedToken() || ''}` } })
      const data = await response.json()
      if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(' · ') : data.message || 'Não foi possível cancelar o Pix.')
      sessionStorage.removeItem(`dialharbor:pix-session:${user.id}`)
      setPixSessionId(null); setPix(null); setQuote(null); setSaved(false); setPixNotice('Cobrança anterior cancelada. Atualize a sacola antes de gerar outro Pix.'); setPaymentConfirmed(false)
      const fresh = await cartRequest(); setCart(fresh); onCartRefresh(fresh)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível cancelar o Pix.') }
    finally { setSubmitting(false) }
  }
  const groups = cart?.groups || []
  const count = groups.reduce((sum, group) => sum + group.items.reduce((n, item) => n + item.quantity, 0), 0)
  const subtotal = groups.reduce((sum, group) => sum + group.subtotalCents, 0)
  const shipping = quote?.shippingCents ?? groups.reduce((sum, group) => sum + group.shippingCents, 0)
  const quotedTotal = subtotal + shipping
  const unavailable = groups.some(group => group.items.some(item => !item.available))
  const belowPaymentMinimum = count > 0 && quotedTotal < 1000
  function set<K extends keyof Delivery>(key: K, value: Delivery[K]) { setDelivery(current => ({ ...current, [key]: value })); setSaved(false); setQuote(null); setError('') }
  async function saveDelivery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const value = (key: keyof Delivery) => String(fields.get(key) || '').trim()
    const rawPhone = value('phone').replace(/\D/g, '')
    const phone = rawPhone.startsWith('55') && [12, 13].includes(rawPhone.length) ? rawPhone.slice(2) : rawPhone
    const cleaned: Delivery = { recipientName: value('recipientName'), phone, zipCode: value('zipCode').replace(/\D/g, ''), street: value('street'), streetNumber: value('streetNumber'), complement: value('complement'), district: value('district'), city: value('city'), state: value('state').toUpperCase() }
    if (!/^\d{10,11}$/.test(cleaned.phone)) { setError('Informe um telefone brasileiro com DDD. O código +55 pode ser incluído.'); return }
    if (!/^\d{8}$/.test(cleaned.zipCode)) { setError('Informe um CEP com 8 dígitos.'); return }
    if (!/^[A-Z]{2}$/.test(cleaned.state)) { setError('Informe a UF com 2 letras, como PR.'); return }
    setQuoteLoading(true); setSaved(false); setQuote(null); setError('')
    try {
      const response = await fetch('/api/shipping/quote', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${savedToken() || ''}` }, body: JSON.stringify({ zipCode: cleaned.zipCode }) })
      const data = await response.json() as ShippingQuote & { message?: string }
      if (!response.ok) throw new Error(data.message || 'Não foi possível cotar o frete.')
      setQuote(data)
      if (!data.available) throw new Error('Uma loja da sacola não entrega neste CEP. Confira as faixas de entrega ou ajuste sua sacola.')
      sessionStorage.setItem(storageKey, JSON.stringify(cleaned))
      setDelivery(cleaned); setSaved(true)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível cotar o frete.') }
    finally { setQuoteLoading(false) }
  }
  async function pay() {
    if (!saved || !quote?.available || submitting || !paymentsReady) return
    const payerDocument = document.replace(/\D/g, '')
    if (!/^(\d{11}|\d{14})$/.test(payerDocument)) { setError('Informe o CPF ou CNPJ do pagador.'); return }
    const previousPixId = sessionStorage.getItem(`dialharbor:pix-session:${user.id}`)
    if (method === 'PIX' && previousPixId && !pixSessionId) {
      setSubmitting(true); setError('')
      try {
        const response = await fetch(`/api/payments/sessions/${previousPixId}/status`, { headers: { Authorization: `Bearer ${savedToken() || ''}` } })
        const previous = await response.json()
        if (!response.ok) throw new Error('Não foi possível conferir o Pix anterior. Confira seus pedidos antes de tentar novamente.')
        if (previous.status === 'PAID') { sessionStorage.removeItem(`dialharbor:pix-session:${user.id}`); setError('O Pix anterior já foi pago. Confira o pedido em Minha conta.'); return }
        if (previous.status === 'READY' && previous.method === 'PIX') {
          if (previous.amountCents !== quotedTotal) {
            const cancellation = await fetch(`/api/payments/sessions/${previousPixId}/pix`, { method: 'DELETE', headers: { Authorization: `Bearer ${savedToken() || ''}` } })
            const cancellationResult = await cancellation.json()
            if (!cancellation.ok) throw new Error(Array.isArray(cancellationResult.message) ? cancellationResult.message.join(' · ') : cancellationResult.message || 'Não foi possível cancelar o Pix anterior.')
            sessionStorage.removeItem(`dialharbor:pix-session:${user.id}`)
            const fresh = await cartRequest(); setCart(fresh); onCartRefresh(fresh)
            if (fresh.totalCents !== cart?.totalCents) { setError('A sacola mudou após cancelar o Pix anterior. Confira o novo total e clique novamente.'); return }
          } else {
            setPixSessionId(previousPixId)
            void loadPix(previousPixId)
            return
          }
        }
        sessionStorage.removeItem(`dialharbor:pix-session:${user.id}`)
      } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível conferir o Pix anterior.'); return }
      finally { setSubmitting(false) }
    }
    const requestKeyName = `dialharbor:payment-request:${user.id}`
    const requestKey = sessionStorage.getItem(requestKeyName) || crypto.randomUUID()
    sessionStorage.setItem(requestKeyName, requestKey)
    setSubmitting(true); setError('')
    try {
      const sendCheckout = (key: string) => fetch('/api/payments/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${savedToken() || ''}` }, body: JSON.stringify({ ...delivery, document: payerDocument, method, requestKey: key, shippingQuoteCents: shipping, expectedTotalCents: quotedTotal }) })
      let response = await sendCheckout(requestKey)
      let data = await response.json()
      if (!response.ok && data.code === 'CHECKOUT_RETRY') {
        const freshKey = crypto.randomUUID()
        sessionStorage.setItem(requestKeyName, freshKey)
        response = await sendCheckout(freshKey)
        data = await response.json()
      }
      if (!response.ok) {
        const message = Array.isArray(data.message) ? data.message.join(' · ') : data.message || 'Não foi possível criar a cobrança.'
        if (message.startsWith('Asaas recusou') || data.code === 'CHECKOUT_RETRY' || data.code === 'ACTIVE_PIX') sessionStorage.removeItem(requestKeyName)
        if (data.code === 'ACTIVE_PIX' && typeof data.paymentSessionId === 'string') {
          setPixSessionId(data.paymentSessionId)
          sessionStorage.setItem(`dialharbor:pix-session:${user.id}`, data.paymentSessionId)
          void loadPix(data.paymentSessionId)
        }
        throw new Error(message)
      }
      if (!/^https:\/\/([a-z0-9-]+\.)*asaas\.com\//i.test(data.invoiceUrl || '')) throw new Error('O Asaas não retornou uma página segura de pagamento.')
      sessionStorage.removeItem(requestKeyName)
      if (method === 'PIX') { setPixSessionId(data.paymentSessionId); sessionStorage.setItem(`dialharbor:pix-session:${user.id}`, data.paymentSessionId); setPix(null); setSubmitting(false); void loadPix(data.paymentSessionId) }
      else window.location.assign(data.invoiceUrl)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível iniciar o pagamento.'); setSubmitting(false) }
  }
  return <main className="checkout-page"><div className="checkout-wrap"><button className="checkout-back" onClick={onBack}><ArrowLeft size={16}/> Voltar à loja</button><div className="checkout-title"><span>COMPRA DIALHARBOR</span><h1>Finalização da compra</h1><p>Confira seus produtos e prepare os dados da entrega.</p></div><div className="checkout-layout"><div className="checkout-forms">
    <section className="checkout-card checkout-intro"><ShieldCheck size={22}/><div><strong>Pagamento seguro</strong><p>O Pix aparece nesta página após a confirmação dos dados. Para cartão e boleto, você seguirá para o ambiente seguro do Asaas. O pedido só será confirmado após o pagamento.</p></div></section>
    {error && <p className="checkout-error" role="alert">{error}</p>}
    <section className="checkout-card"><div className="checkout-section-title"><MapPin size={21}/><div><span>ETAPA 01</span><h2>Entrega</h2></div></div><form className="checkout-delivery" onSubmit={saveDelivery}><label className="wide">Nome de quem recebe<input required minLength={2} maxLength={120} autoComplete="name" name="recipientName" value={delivery.recipientName} onChange={e => set('recipientName', e.target.value)}/></label><label>Telefone com DDD<input required inputMode="tel" autoComplete="tel" name="phone" value={delivery.phone} onChange={e => set('phone', e.target.value)}/></label><label>CEP<input required inputMode="numeric" autoComplete="postal-code" name="zipCode" value={delivery.zipCode} onChange={e => set('zipCode', e.target.value)}/></label><label className="wide">Rua ou avenida<input required autoComplete="address-line1" name="street" value={delivery.street} onChange={e => set('street', e.target.value)}/></label><label>Número<input required name="streetNumber" value={delivery.streetNumber} onChange={e => set('streetNumber', e.target.value)}/></label><label>Complemento<input name="complement" value={delivery.complement} onChange={e => set('complement', e.target.value)}/></label><label>Bairro<input required name="district" value={delivery.district} onChange={e => set('district', e.target.value)}/></label><label>Cidade<input required autoComplete="address-level2" name="city" value={delivery.city} onChange={e => set('city', e.target.value)}/></label><label>UF<input required maxLength={2} autoComplete="address-level1" name="state" value={delivery.state} onChange={e => set('state', e.target.value)}/></label><button type="submit">{quoteLoading ? 'Calculando frete...' : saved ? 'Entrega e frete confirmados' : 'Conferir entrega e frete'}</button></form><p className="checkout-hint">Os dados ficam neste navegador durante a sessão. Serão conferidos novamente antes de criar o pedido.</p></section>
    <section className="checkout-card"><div className="checkout-section-title"><CreditCard size={21}/><div><span>ETAPA 02</span><h2>Forma de pagamento</h2></div></div><label className="checkout-payer">CPF ou CNPJ do pagador<input inputMode="numeric" autoComplete="off" value={document} onChange={event => setDocument(event.target.value)} placeholder="Somente números" maxLength={18}/></label><div className="checkout-methods" role="radiogroup" aria-label="Forma de pagamento preferida">{([{ key: 'PIX', title: 'Pix', note: 'Pagamento instantâneo', icon: QrCode }, { key: 'CREDIT_CARD', title: 'Cartão de crédito', note: 'Página segura exclusiva para cartão', icon: CreditCard }, { key: 'BOLETO', title: 'Boleto', note: 'Vencimento informado pelo Asaas', icon: FileText }] as const).map(option => <button type="button" role="radio" aria-checked={method === option.key} className={method === option.key ? 'active' : ''} key={option.key} onClick={() => { if (!pixSessionId) setMethod(option.key) }}><option.icon size={21}/><span><strong>{option.title}</strong><small>{option.note}</small></span><i aria-hidden="true"/></button>)}</div><p className="checkout-hint"><LockKeyhole size={14}/> O Pix aparece aqui. Para cartão, você segue a um checkout exclusivo e seguro do Asaas.</p></section>
      </div><aside className="checkout-summary">{pixSessionId && <section className="checkout-card checkout-pix" aria-live="polite"><div className="checkout-section-title"><QrCode size={22}/><div><span>PAGAMENTO PIX</span><h2>{paymentConfirmed ? 'Pagamento confirmado' : 'Pix da compra'}</h2></div></div>{paymentConfirmed ? <p>O pagamento foi confirmado. Acompanhe seus pedidos na sua conta.</p> : <><p>Confira o valor da cobrança antes de pagar: <strong>{pix ? brl(pix.amountCents) : pixNotice ? 'confira o aviso abaixo' : 'carregando...'}</strong>. Use o QR Code no aplicativo do seu banco ou copie o código abaixo. O pedido só será confirmado após o Asaas confirmar o pagamento.</p>{pix?.encodedImage && <img className="checkout-pix-code" src={`data:image/png;base64,${pix.encodedImage}`} alt="QR Code Pix da compra"/>}{pix?.payload && <div className="checkout-pix-copy"><input readOnly aria-label="Código Pix copia e cola" value={pix.payload}/><button onClick={() => void navigator.clipboard.writeText(pix.payload).then(() => setPixNotice('Código Pix copiado.')).catch(() => setPixNotice('Não foi possível copiar. Selecione o código manualmente.'))}>Copiar código</button></div>}{pixNotice && <p role="status">{pixNotice}</p>}{pix?.expirationDate && <small>Validade do QR Code: {pix.expirationDate}</small>}<button type="button" className="checkout-pix-cancel" disabled={submitting} onClick={() => void cancelPix()}>Cancelar este Pix e liberar o pedido</button></>}</section>}<div className="checkout-card"><span className="checkout-kicker">ETAPA 03</span><h2>Resumo do pedido</h2>{loading && <p>Atualizando sacola...</p>}{!loading && count === 0 && <p>Sua sacola está vazia. Escolha um produto para continuar.</p>}{groups.map(group => <div className="checkout-group" key={group.seller.storeName}><strong>Vendido por {group.seller.storeName}</strong>{group.items.map(item => <div className="checkout-item" key={item.listingId}>{item.photos[0]?.url ? <img src={item.photos[0].url} alt=""/> : <div className="checkout-item-placeholder" aria-hidden="true">⌚</div>}<div><b>{item.title}</b><small>{item.quantity} × {brl(item.priceCents)}</small>{!item.available && <small className="checkout-unavailable">Indisponível no momento</small>}</div></div>)}</div>)}<div className="checkout-totals"><div><span>Produtos</span><strong>{brl(subtotal)}</strong></div><div><span>Frete para o CEP informado</span><strong>{quote?.available ? brl(shipping) : 'Informe o CEP'}</strong></div><div className="checkout-total"><span>Total estimado</span><strong>{quote?.available ? brl(quotedTotal) : brl(cart?.totalCents || 0)}</strong></div></div>{quote?.groups.map(group => <p className="checkout-hint" key={group.sellerId}>{group.storeName}: {group.available ? `${brl(group.shippingCents || 0)}${group.minDays ? ` · ${group.minDays} a ${group.maxDays} dias úteis após o envio` : ' · prazo a confirmar com a loja'}` : 'não entrega neste CEP'}</p>)}{belowPaymentMinimum && <p className="checkout-error">O Asaas exige cobrança mínima de R$ 10,00. Ajuste a sacola para continuar.</p>}{unavailable && <p className="checkout-error">Um produto da sacola ficou indisponível. Volte à loja para ajustar a quantidade.</p>}<button className="checkout-submit" disabled={!paymentsReady || !saved || !quote?.available || loading || quoteLoading || submitting || !!pixSessionId || count === 0 || unavailable || belowPaymentMinimum} onClick={() => void pay()}>{submitting ? 'Preparando cobrança...' : `Continuar com ${method === 'PIX' ? 'Pix' : method === 'BOLETO' ? 'boleto' : 'cartão'}`}</button><p className="checkout-disabled">{paymentsReady ? pixSessionId ? 'Confira o Pix acima ou cancele a cobrança anterior para iniciar outra.' : saved ? method === 'PIX' ? 'O QR Code aparecerá nesta página.' : 'Você será encaminhado ao Asaas para concluir o pagamento.' : 'Salve os dados de entrega para continuar.' : 'Pagamento temporariamente indisponível.'}</p></div><div className="checkout-assurance"><Truck size={18}/><span>Valores e estoque são conferidos ao criar o pedido. A confirmação depende do pagamento.</span></div></aside></div></div></main>
}
