import { useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { login, register, type AuthResult, type RegisterInput, type User } from './auth'
import './auth.css'

export default function AuthPanel({ user, onClose, onAuthenticated, onLogout, onOrders }: { user: User | null; onClose: () => void; onAuthenticated: (result: AuthResult) => void; onLogout: () => void; onOrders: () => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [role, setRole] = useState<'CUSTOMER' | 'SELLER'>('CUSTOMER')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    const value = (name: string) => String(fields.get(name) || '').trim()
    setBusy(true)
    setError('')
    try {
      let result: AuthResult
      if (mode === 'login') result = await login(value('email'), value('password'))
      else {
        const input: RegisterInput = { name: value('name'), email: value('email'), password: value('password'), role,
          ...(role === 'SELLER' ? { seller: { storeName: value('storeName'), document: value('document').replace(/\D/g, ''), description: value('description') } } : {}) }
        result = await register(input)
      }
      onAuthenticated(result)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível acessar sua conta.') }
    finally { setBusy(false) }
  }
  return <div className="auth-overlay" onMouseDown={onClose}><section className="auth-panel" role="dialog" aria-modal="true" aria-label="Conta DialHarbor" onMouseDown={event => event.stopPropagation()}>
    <button className="auth-close" onClick={onClose} aria-label="Fechar"><X size={21}/></button>
    <span className="auth-eyebrow">DialHarbor ✦ SUA CONTA</span>
    {user ? <><h2>Olá, {user.name}.</h2><p>{user.email}</p>{user.role === 'SELLER' && <p>Sua loja precisa de aprovação antes de publicar anúncios.</p>}{user.role === 'CUSTOMER' && <button className="auth-submit" onClick={onOrders}>Meus pedidos e avaliações</button>}<button className="auth-submit" onClick={onLogout}>Sair da conta</button></> : <>
      <h2>{mode === 'login' ? 'Bem-vindo de volta.' : 'Comece por aqui.'}</h2>
      <div className="auth-tabs"><button aria-pressed={mode === 'login'} onClick={() => { setMode('login'); setError('') }}>Entrar</button><button aria-pressed={mode === 'register'} onClick={() => { setMode('register'); setError('') }}>Criar conta</button></div>
      <form onSubmit={submit}>
        {mode === 'register' && <><label>Nome<input name="name" autoComplete="name" required maxLength={120}/></label><label>Tipo de conta<select value={role} onChange={event => setRole(event.target.value as 'CUSTOMER' | 'SELLER')}><option value="CUSTOMER">Cliente</option><option value="SELLER">Vendedor</option></select></label>{role === 'SELLER' && <><label>Nome da loja<input name="storeName" required maxLength={120}/></label><label>CPF ou CNPJ<input name="document" inputMode="numeric" required/></label><label>Descrição da loja<textarea name="description" required maxLength={1000}/></label></>}</>}
        <label>E-mail<input name="email" type="email" autoComplete="email" required/></label><label>Senha<input name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 8 : undefined} maxLength={72}/></label>
        {error && <p className="auth-error" role="alert">{error}</p>}<button className="auth-submit" disabled={busy}>{busy ? 'Aguarde...' : mode === 'login' ? 'Entrar' : 'Criar conta'}</button>
      </form>
    </>}
  </section></div>
}
