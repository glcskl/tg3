import { adminBaseFromEndpoint, getEndpoint } from './ai.js'

async function adminRequest(path, { password, method = 'GET', body } = {}) {
  const base = adminBaseFromEndpoint(getEndpoint())
  if (!base) throw new Error('Сначала укажите адрес прокси в настройках ИИ-ассистента.')
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-Admin-Password': password || '',
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(data.error || `Ошибка ${response.status}`)
    error.status = response.status
    throw error
  }
  return data
}

export function adminLogin(password) {
  return adminRequest('/login', { password, method: 'POST', body: {} })
}

export function adminListCodes(password) {
  return adminRequest('/codes', { password })
}

export function adminCreateCode(password, payload) {
  return adminRequest('/codes', { password, method: 'POST', body: payload })
}

export function adminRevokeCode(password, id) {
  return adminRequest('/codes/revoke', { password, method: 'POST', body: { id } })
}

export function adminDeleteCode(password, id) {
  return adminRequest('/codes/delete', { password, method: 'POST', body: { id } })
}
