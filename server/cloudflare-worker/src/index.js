import { buildFallbackPlan, buildSystemPrompt, sanitizePlan } from './schema.js'

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
}

const AI_RATE_LIMIT = 20
const ADMIN_RATE_LIMIT = 12
const MAX_PROMPT = 600

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const origin = request.headers.get('Origin') || ''

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(env, origin) })
    }

    try {
      if (url.pathname === '/api/health' && request.method === 'GET') {
        return respond(
          {
            ok: true,
            provider: (env.AI_PROVIDER || 'openai').toLowerCase(),
            configured: Boolean(env.OPENAI_API_KEY || env.GEMINI_API_KEY),
            storage: Boolean(env.COVERCRAFT_KV),
          },
          200,
          env,
          origin,
        )
      }

      if (url.pathname === '/api/ai' && request.method === 'POST') {
        return await handleAi(request, env, origin)
      }

      if (url.pathname.startsWith('/api/admin/')) {
        return await handleAdmin(request, env, origin, url)
      }

      return respond({ error: 'Not found' }, 404, env, origin)
    } catch (error) {
      const status = error instanceof HttpError ? error.status : 500
      const message =
        error instanceof HttpError
          ? error.message
          : 'Внутренняя ошибка прокси. Проверьте логи Worker и переменные окружения.'
      return respond({ error: message }, status, env, origin)
    }
  },
}

async function handleAi(request, env, origin) {
  requireKv(env)
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown'
  const allowed = await rateLimit(env, `ai:${ip}`, AI_RATE_LIMIT)
  if (!allowed) throw new HttpError(429, 'Слишком много запросов. Подождите минуту.')

  const code = String(request.headers.get('X-Invite-Code') || '').trim().toUpperCase()
  if (!code) throw new HttpError(401, 'Нужен инвайт-код доступа.')

  const hash = await sha256Hex(code)
  const raw = await env.COVERCRAFT_KV.get(`code:${hash}`)
  if (!raw) throw new HttpError(401, 'Инвайт-код не найден.')

  let record
  try {
    record = JSON.parse(raw)
  } catch {
    throw new HttpError(500, 'Запись кода повреждена. Создайте новый код в админке.')
  }

  if (record.revoked) throw new HttpError(403, 'Инвайт-код заблокирован.')
  if (record.expiresAt && Date.now() > new Date(record.expiresAt).getTime()) {
    throw new HttpError(403, 'Срок действия инвайт-кода истёк.')
  }
  if (Number(record.used || 0) >= Number(record.limit || 0)) {
    throw new HttpError(403, 'Лимит запросов по этому коду исчерпан.')
  }

  const body = await readJson(request)
  const prompt = String(body.prompt || '').trim()
  if (prompt.length < 3) throw new HttpError(400, 'Опишите идею обложки подробнее.')
  if (prompt.length > MAX_PROMPT) throw new HttpError(400, 'Запрос слишком длинный.')
  const format = body.format === 'vertical' ? 'vertical' : 'wide'

  let plan
  let model = ''
  let source = 'ai'
  let warning = ''
  try {
    const result = await callModel(prompt, format, env)
    plan = sanitizePlan(result.plan, prompt, format)
    model = result.model || ''
  } catch (error) {
    console.error('LLM failed, serving fallback plan:', error?.message || error)
    plan = sanitizePlan(buildFallbackPlan(prompt, format), prompt, format)
    source = 'fallback'
    warning = 'ИИ временно недоступен, собран резервный план. Запрос не списан с лимита.'
  }

  let next = record
  if (source === 'ai') {
    next = {
      ...record,
      used: Number(record.used || 0) + 1,
      lastUsedAt: new Date().toISOString(),
    }
    try {
      await env.COVERCRAFT_KV.put(`code:${hash}`, JSON.stringify(next))
    } catch (error) {
      console.error('KV usage write failed:', error?.message || error)
    }
  }

  return respond(
    {
      plan,
      rationale: plan.rationale || '',
      source,
      model,
      warning,
      remaining: Math.max(0, Number(next.limit || 0) - Number(next.used || 0)),
      limit: Number(next.limit || 0),
    },
    200,
    env,
    origin,
  )
}

async function callModel(prompt, format, env) {
  const provider = String(env.AI_PROVIDER || 'openai').toLowerCase()
  if (provider === 'gemini') return callGemini(prompt, format, env)
  return callOpenAi(prompt, format, env)
}

async function callOpenAi(prompt, format, env) {
  if (!env.OPENAI_API_KEY) {
    throw new HttpError(500, 'OPENAI_API_KEY не задан в секретах Worker.')
  }
  const base = String(env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '')
  const model = env.OPENAI_MODEL || 'gpt-4o-mini'
  const payload = {
    model,
    temperature: 0.75,
    max_tokens: 1200,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: buildSystemPrompt() },
      {
        role: 'user',
        content: `Формат холста: ${format}. Запрос пользователя: ${prompt}`,
      },
    ],
  }

  let response = await fetchWithTimeout(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok && response.status === 400) {
    const details = await response.text()
    if (/response_format|json_object/i.test(details)) {
      delete payload.response_format
      response = await fetchWithTimeout(`${base}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.OPENAI_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })
    }
  }

  if (!response.ok) {
    throw new HttpError(502, `Провайдер LLM вернул ошибку ${response.status}.`)
  }
  const data = await response.json()
  const text = data?.choices?.[0]?.message?.content
  if (typeof text !== 'string') throw new HttpError(502, 'Пустой ответ провайдера LLM.')
  return { plan: parseModelJson(text), model: data.model || model }
}

async function callGemini(prompt, format, env) {
  if (!env.GEMINI_API_KEY) {
    throw new HttpError(500, 'GEMINI_API_KEY не задан в секретах Worker.')
  }
  const model = env.GEMINI_MODEL || 'gemini-2.0-flash'
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model,
  )}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`
  const response = await fetchWithTimeout(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: buildSystemPrompt() }] },
      contents: [
        {
          role: 'user',
          parts: [{ text: `Формат холста: ${format}. Запрос пользователя: ${prompt}` }],
        },
      ],
      generationConfig: {
        temperature: 0.75,
        responseMimeType: 'application/json',
        maxOutputTokens: 1600,
      },
    }),
  })
  if (!response.ok) {
    throw new HttpError(502, `Gemini вернул ошибку ${response.status}.`)
  }
  const data = await response.json()
  const parts = data?.candidates?.[0]?.content?.parts || []
  const text = parts.map((part) => part.text || '').join('')
  if (!text) throw new HttpError(502, 'Пустой ответ Gemini.')
  return { plan: parseModelJson(text), model }
}

function parseModelJson(text) {
  const cleaned = String(text || '')
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim()
  try {
    return JSON.parse(cleaned)
  } catch {
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1))
      } catch {
        /* ниже отдаём понятную ошибку */
      }
    }
  }
  throw new HttpError(502, 'Не удалось разобрать JSON в ответе модели.')
}

async function handleAdmin(request, env, origin, url) {
  requireKv(env)
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown'
  const allowed = await rateLimit(env, `admin:${ip}`, ADMIN_RATE_LIMIT)
  if (!allowed) throw new HttpError(429, 'Слишком много попыток. Подождите минуту.')

  if (!env.ADMIN_PASSWORD) {
    throw new HttpError(503, 'ADMIN_PASSWORD не задан в секретах Worker.')
  }
  const password = request.headers.get('X-Admin-Password') || ''
  if (!safeEqual(password, env.ADMIN_PASSWORD)) {
    throw new HttpError(401, 'Неверный мастер-пароль.')
  }

  if (url.pathname === '/api/admin/login' && request.method === 'POST') {
    return respond({ ok: true }, 200, env, origin)
  }

  if (url.pathname === '/api/admin/codes') {
    if (request.method === 'GET') {
      return respond({ codes: await listCodes(env) }, 200, env, origin)
    }
    if (request.method === 'POST') {
      const body = await readJson(request)
      const created = await createCode(env, body)
      return respond(created, 200, env, origin)
    }
  }

  if (url.pathname === '/api/admin/codes/revoke' && request.method === 'POST') {
    const body = await readJson(request)
    const id = String(body.id || '')
    if (!id) throw new HttpError(400, 'Не передан id кода.')
    const key = `code:${id}`
    const raw = await env.COVERCRAFT_KV.get(key)
    if (!raw) throw new HttpError(404, 'Код не найден.')
    const record = JSON.parse(raw)
    record.revoked = true
    record.revokedAt = new Date().toISOString()
    await env.COVERCRAFT_KV.put(key, JSON.stringify(record))
    return respond({ ok: true }, 200, env, origin)
  }

  if (url.pathname === '/api/admin/codes/delete' && request.method === 'POST') {
    const body = await readJson(request)
    const id = String(body.id || '')
    if (!id) throw new HttpError(400, 'Не передан id кода.')
    await env.COVERCRAFT_KV.delete(`code:${id}`)
    return respond({ ok: true }, 200, env, origin)
  }

  throw new HttpError(404, 'Метод админ-API не найден.')
}

async function listCodes(env) {
  const listed = await env.COVERCRAFT_KV.list({ prefix: 'code:', limit: 1000 })
  const entries = await Promise.all(
    listed.keys.map(async (key) => {
      const raw = await env.COVERCRAFT_KV.get(key.name)
      if (!raw) return null
      try {
        return { ...JSON.parse(raw), id: key.name.slice('code:'.length) }
      } catch {
        return null
      }
    }),
  )
  return entries
    .filter(Boolean)
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
}

async function createCode(env, body) {
  const limit = clampInt(body.limit, 1, 1000, 10)
  const days = clampInt(body.expiresInDays, 0, 3650, 0)
  const label = String(body.label || 'Без названия').trim().slice(0, 40) || 'Без названия'
  let raw = ''
  let hash = ''
  for (let attempt = 0; attempt < 5; attempt += 1) {
    raw = generateCode()
    hash = await sha256Hex(raw)
    const existing = await env.COVERCRAFT_KV.get(`code:${hash}`)
    if (!existing) break
  }
  if (!raw || !hash) throw new HttpError(500, 'Не удалось сгенерировать код.')
  const createdAt = new Date().toISOString()
  const record = {
    preview: `CC-••••-${raw.slice(-4)}`,
    label,
    limit,
    used: 0,
    revoked: false,
    createdAt,
    expiresAt: days > 0 ? new Date(Date.now() + days * 86400000).toISOString() : null,
    lastUsedAt: null,
  }
  await env.COVERCRAFT_KV.put(`code:${hash}`, JSON.stringify(record))
  return { code: raw, record: { ...record, id: hash } }
}

function clampInt(value, min, max, fallback) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, Math.trunc(number)))
}

function generateCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = new Uint8Array(8)
  crypto.getRandomValues(bytes)
  const chars = Array.from(bytes, (byte) => alphabet[byte % alphabet.length])
  return `CC-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}`
}

async function sha256Hex(value) {
  const data = new TextEncoder().encode(value)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false
  const left = new TextEncoder().encode(a)
  const right = new TextEncoder().encode(b)
  let difference = left.length ^ right.length
  const length = Math.max(left.length, right.length)
  for (let i = 0; i < length; i += 1) {
    difference |= (left[i % left.length] || 0) ^ (right[i % right.length] || 0)
  }
  return difference === 0
}

// Fail-open: KV free tier caps daily writes, and a broken counter must not block real users.
async function rateLimit(env, key, limit) {
  try {
    const minute = Math.floor(Date.now() / 60000)
    const bucket = `rl:${key}:${minute}`
    const raw = await env.COVERCRAFT_KV.get(bucket)
    const count = Number(raw || 0)
    if (count >= limit) return false
    await env.COVERCRAFT_KV.put(bucket, String(count + 1), { expirationTtl: 90 })
  } catch (error) {
    console.error('Rate limit KV error:', error?.message || error)
  }
  return true
}

const PROVIDER_TIMEOUT_MS = 25000

async function fetchWithTimeout(url, options, timeoutMs = PROVIDER_TIMEOUT_MS) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

function requireKv(env) {
  if (!env.COVERCRAFT_KV) {
    throw new HttpError(500, 'KV namespace COVERCRAFT_KV не подключён.')
  }
}

async function readJson(request) {
  try {
    return await request.json()
  } catch {
    return {}
  }
}

function allowedOrigins(env) {
  const configured = String(env.ALLOWED_ORIGIN || 'https://glcskl.github.io')
  return configured
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function corsHeaders(env, origin) {
  const origins = allowedOrigins(env)
  const allow = origins.includes('*') ? '*' : origins.includes(origin) ? origin : origins[0] || ''
  return {
    ...JSON_HEADERS,
    'Access-Control-Allow-Origin': allow || 'https://glcskl.github.io',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Invite-Code, X-Admin-Password',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}

function respond(data, status, env, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: corsHeaders(env, origin),
  })
}
