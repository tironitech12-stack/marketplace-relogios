const base = (import.meta.env.PROD ? '/api' : import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')

export type User = { id: string; name: string; email: string; role: 'CUSTOMER' | 'SELLER' | 'ADMIN' }
export type AuthResult = { accessToken: string; user: User }
export type RegisterInput = { name: string; email: string; password: string; role: 'CUSTOMER' | 'SELLER'; seller?: { storeName: string; document: string; description: string } }

export const savedToken = () => sessionStorage.getItem('aurel_token')
export const saveToken = (token: string) => sessionStorage.setItem('aurel_token', token)
export const clearToken = () => sessionStorage.removeItem('aurel_token')

async function request<T>(path: string, body?: object, token?: string): Promise<T> {
  const response = await fetch(`${base}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const data: unknown = await response.json()
  if (!response.ok) {
    const error = data as { message?: string | string[] }
    throw new Error(Array.isArray(error.message) ? error.message.join(' · ') : error.message || 'Não foi possível concluir a solicitação.')
  }
  return data as T
}

export const login = (email: string, password: string) => request<AuthResult>('/auth/login', { email, password })
export const register = (input: RegisterInput) => request<AuthResult>('/auth/register', input)
export const getMe = (token: string) => request<User>('/auth/me', undefined, token)
