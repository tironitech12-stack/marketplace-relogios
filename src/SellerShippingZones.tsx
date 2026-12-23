import { useEffect, useState, type FormEvent } from 'react'
import { savedToken } from './auth'

type Zone = { id: string; cepStart: string; cepEnd: string; priceCents: number; minDays: number; maxDays: number }
const money = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export default function SellerShippingZones() {
  const [zones, setZones] = useState<Zone[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function api(path: string, method = 'GET', body?: object) {
    const response = await fetch(`/api/seller/shipping-zones${path}`, { method, headers: { Authorization: `Bearer ${savedToken() || ''}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
    const data = await response.json()
    if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(' · ') : data.message || 'Não foi possível salvar o frete.')
    return data
  }
  async function load() { try { setZones(await api('') as Zone[]) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível carregar as faixas.') } }
  useEffect(() => { void load() }, [])
  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('')
    const form = event.currentTarget
    const fields = new FormData(form)
    try {
      await api('', 'POST', { cepStart: String(fields.get('cepStart') || ''), cepEnd: String(fields.get('cepEnd') || ''), priceCents: Math.round(Number(fields.get('price')) * 100), minDays: Number(fields.get('minDays')), maxDays: Number(fields.get('maxDays')) })
      form.reset(); await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível salvar a faixa.') }
    finally { setBusy(false) }
  }
  async function remove(id: string) {
    setBusy(true); setError('')
    try { await api(`/${id}`, 'DELETE'); await load() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível remover a faixa.') }
    finally { setBusy(false) }
  }
  return <section className="so-shipping"><h3>Frete por CEP</h3><p>Defina o valor e o prazo de entrega por faixa de CEP. O valor vale para o pedido inteiro da sua loja. Sem faixas, o sistema continua usando o frete fixo de cada anúncio, sem prazo estimado.</p>
    {error && <p className="so-error" role="alert">{error}</p>}
    <form className="so-shipping-form" onSubmit={event => void add(event)}><label>CEP inicial<input name="cepStart" inputMode="numeric" pattern="[0-9]{5}-?[0-9]{3}" placeholder="80000000" required/></label><label>CEP final<input name="cepEnd" inputMode="numeric" pattern="[0-9]{5}-?[0-9]{3}" placeholder="89999999" required/></label><label>Frete (R$)<input name="price" type="number" min="0" step="0.01" required/></label><label>Prazo mínimo (dias úteis)<input name="minDays" type="number" min="1" max="90" required/></label><label>Prazo máximo (dias úteis)<input name="maxDays" type="number" min="1" max="90" required/></label><button disabled={busy}>Adicionar faixa</button></form>
    <div className="so-shipping-zones">{zones.map(zone => <div key={zone.id}><strong>{zone.cepStart}–{zone.cepEnd}</strong><span>{money(zone.priceCents)} · {zone.minDays} a {zone.maxDays} dias úteis</span><button type="button" disabled={busy} onClick={() => void remove(zone.id)}>Remover</button></div>)}</div>
  </section>
}
