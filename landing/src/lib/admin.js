import { adminBaseFromEndpoint, getEndpoint } from './ai.js'

const ADMIN_TIMEOUT_MS = 20000

async function fetchWithTimeout(url, options, timeoutMs) {
  if (typeof AbortController === 'undefined') return fetch(url, options)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

async function adminOnce(path, { password, method = 'GET', body } = {}) {
  const base = adminBaseFromEndpoint(getEndpoint())
  if (!base) throw new Error('Сначала укажите адрес прокси в настройках ИИ-ассистента.')
  let response
  try {
    response = await fetchWithTimeout(
      `${base}${path}`,
      {
        method,
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Password': String(password || '').trim(),
        },
        body: body ? JSON.stringify(body) : undefined,
      },
      ADMIN_TIMEOUT_MS,
    )
  } catch (networkError) {
    const error = new Error(
      networkError?.name === 'AbortError'
        ? 'Worker не ответил за 20 секунд. Проверьте соединение и попробуйте снова.'
        : 'Не удалось связаться с Worker. Проверьте интернет и адрес прокси.',
    )
    error.retryable = true
    throw error
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(data.error || `Ошибка ${response.status}`)
    error.status = response.status
    error.retryable = response.status >= 500 || response.status === 408
    throw error
  }
  return data
}

async function adminRequest(path, options = {}) {
  let lastError
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await adminOnce(path, options)
    } catch (error) {
      lastError = error
      if (!error?.retryable || attempt > 0) break
      await new Promise((resolve) => setTimeout(resolve, 500))
    }
  }
  throw lastError || new Error('Запрос к Worker не удался.')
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
