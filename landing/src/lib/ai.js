import {
  ALIGNS,
  BLEND_MODES,
  DEFAULT_LAYER_ORDER,
  EFFECTS,
  FORMATS,
  FONTS,
  FRAMES,
  GUIDES,
  LOOKS,
  PHOTOS,
  POSITIONS,
  PRESETS,
} from './presets.js'

const ENDPOINT_KEY = 'covercraft.ai.endpoint.v1'
const CODE_KEY = 'covercraft.ai.code.v1'

export const DEFAULT_ENDPOINT = import.meta.env.VITE_AI_ENDPOINT || ''

const num = (value, min, max) => {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return undefined
  return Math.min(max, Math.max(min, parsed))
}

const bool = (value) => (typeof value === 'boolean' ? value : undefined)

const color = (value) => {
  if (typeof value !== 'string') return undefined
  const raw = value.trim()
  const short = raw.match(/^#([0-9a-f]{3})$/i)
  if (short) {
    return `#${short[1]
      .split('')
      .map((char) => `${char}${char}`)
      .join('')
      .toUpperCase()}`
  }
  const full = raw.match(/^#([0-9a-f]{6})$/i)
  if (full) return `#${full[1].toUpperCase()}`
  return undefined
}

const string = (value, max = 80) => {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed ? trimmed.slice(0, max) : undefined
}

const inList = (value, list) => (list.some((item) => item.id === value) ? value : undefined)

const object = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : {})

function applyAliases(source, patch) {
  const aliases = {
    headline: 'title',
    heading: 'title',
    subheadline: 'subtitle',
    subhead: 'subtitle',
    caption: 'subtitle',
    textColor: 'titleColor',
    accentColor: 'gradientFrom',
    safeZone: 'guide',
    stylePreset: 'look',
    textX: 'textOffsetX',
    textY: 'textOffsetY',
    offsetX: 'textOffsetX',
    offsetY: 'textOffsetY',
    positionX: 'textOffsetX',
    positionY: 'textOffsetY',
  }
  for (const [from, to] of Object.entries(aliases)) {
    if (source[from] !== undefined && source[to] === undefined) source[to] = source[from]
  }
  return patch
}

/**
 * Приводит ответ модели к безопасному патчу состояния редактора.
 * Всё, что не прошло проверку, отбрасывается; числа зажимаются в диапазоны.
 */
export function normalizePlan(raw) {
  const source = object(object(raw).plan)
  const root = Object.keys(source).length ? source : object(raw)
  const style = object(root.style)
  const typography = object(root.typography)
  const correction = { ...object(root.colorCorrection), ...object(root.correction) }
  const colors = object(root.colors)
  const merged = { ...style, ...typography, ...correction, ...colors, ...root }
  applyAliases(merged, {})

  const patch = {}

  const preset = inList(merged.preset ?? root.preset, PRESETS)
  if (preset) {
    patch.preset = preset
    Object.assign(patch, PRESETS.find((item) => item.id === preset)?.style || {})
  }
  const look = inList(merged.look ?? merged.stylePreset, LOOKS)
  if (look) {
    patch.look = look
    Object.assign(patch, LOOKS.find((item) => item.id === look)?.style || {})
  }

  const format = inList(merged.format, FORMATS)
  if (format) patch.format = format
  const photo = inList(merged.photo, PHOTOS)
  if (photo) patch.photo = photo
  const font = inList(merged.font, FONTS)
  if (font) patch.font = font
  const effect = inList(merged.effect, EFFECTS)
  if (effect) patch.effect = effect
  const position = inList(merged.position, POSITIONS)
  if (position) patch.position = position
  const align = inList(merged.align, ALIGNS)
  if (align) patch.align = align
  const frame = inList(merged.frame, FRAMES)
  if (frame) patch.frame = frame
  const guide = inList(merged.guide, GUIDES)
  if (guide) patch.guide = guide

  const title = string(merged.title, 64)
  if (title) patch.title = title
  const subtitle = string(merged.subtitle, 48)
  if (subtitle) patch.subtitle = subtitle

  const ranges = {
    temp: [-0.6, 0.6],
    brightness: [0.7, 1.3],
    contrast: [0.7, 1.4],
    saturation: [0, 1.6],
    darken: [0, 0.8],
    zoom: [1, 1.5],
    hue: [-180, 180],
    blur: [0, 12],
    vignette: [0, 0.9],
    grain: [0, 0.4],
    titleSize: [0.6, 1.6],
    lineHeight: [0.9, 1.4],
    letterSpacing: [-3, 14],
    rotation: [-15, 15],
    textOffsetX: [-1, 1],
    textOffsetY: [-1, 1],
    subtitleOpacity: [0, 1],
    strokeWidth: [0, 16],
    shadowBlur: [0, 60],
    shadowOffsetX: [-20, 20],
    shadowOffsetY: [-20, 20],
    shadowOpacity: [0, 1],
    glowBlur: [0, 80],
    glowOpacity: [0, 1],
    gradientAngle: [0, 360],
    overlayOpacity: [0, 0.8],
  }
  for (const [key, [min, max]] of Object.entries(ranges)) {
    if (merged[key] === undefined) continue
    const value = num(merged[key], min, max)
    if (value !== undefined) patch[key] = value
  }

  const colorFields = [
    'titleColor',
    'subtitleColor',
    'strokeColor',
    'shadowColor',
    'glowColor',
    'gradientFrom',
    'gradientTo',
    'overlayColor',
  ]
  for (const key of colorFields) {
    const value = color(merged[key])
    if (value) patch[key] = value
  }

  if (merged.fillMode === 'gradient' || merged.fillMode === 'solid') patch.fillMode = merged.fillMode
  const gradient = object(root.gradient)
  if (Object.keys(gradient).length) {
    if (gradient.enabled === false) patch.fillMode = 'solid'
    else patch.fillMode = 'gradient'
    const from = color(gradient.from ?? gradient.start)
    const to = color(gradient.to ?? gradient.end)
    const angle = num(gradient.angle, 0, 360)
    if (from) patch.gradientFrom = from
    if (to) patch.gradientTo = to
    if (angle !== undefined) patch.gradientAngle = angle
  }

  const stroke = object(root.stroke)
  if (Object.keys(stroke).length) {
    const width = num(stroke.width ?? stroke.strokeWidth, 0, 16)
    if (width !== undefined) patch.strokeWidth = width
    const strokeColor = color(stroke.color ?? stroke.strokeColor)
    if (strokeColor) patch.strokeColor = strokeColor
  }

  const shadow = object(root.shadow)
  if (Object.keys(shadow).length) {
    const blur = num(shadow.blur ?? shadow.shadowBlur, 0, 60)
    const offsetX = num(shadow.offsetX ?? shadow.x, -20, 20)
    const offsetY = num(shadow.offsetY ?? shadow.y, -20, 20)
    const opacity = num(shadow.opacity, 0, 1)
    const shadowColor = color(shadow.color)
    if (blur !== undefined) patch.shadowBlur = blur
    if (offsetX !== undefined) patch.shadowOffsetX = offsetX
    if (offsetY !== undefined) patch.shadowOffsetY = offsetY
    if (opacity !== undefined) patch.shadowOpacity = opacity
    if (shadowColor) patch.shadowColor = shadowColor
  }

  const glow = object(root.glow)
  if (Object.keys(glow).length) {
    const blur = num(glow.blur ?? glow.glowBlur, 0, 80)
    const opacity = num(glow.opacity, 0, 1)
    const glowColor = color(glow.color)
    if (blur !== undefined) patch.glowBlur = blur
    if (opacity !== undefined) patch.glowOpacity = opacity
    if (glowColor) patch.glowColor = glowColor
  }

  const overlay = object(root.overlay)
  if (Object.keys(overlay).length) {
    const overlayColor = color(overlay.color)
    const opacity = num(overlay.opacity, 0, 0.8)
    if (overlayColor) patch.overlayColor = overlayColor
    if (opacity !== undefined) patch.overlayOpacity = opacity
    const blend = inList(overlay.blend, BLEND_MODES)
    if (blend) patch.layers = { ...(patch.layers || {}), overlay: { blend } }
  }

  const layers = object(root.layers)
  if (Object.keys(layers).length) {
    const normalized = { ...(patch.layers || {}) }
    for (const id of ['background', 'overlay', 'title', 'subtitle']) {
      const layer = object(layers[id])
      if (!Object.keys(layer).length) continue
      normalized[id] = {
        ...(normalized[id] || {}),
        ...(bool(layer.visible) !== undefined ? { visible: layer.visible } : {}),
        ...(bool(layer.locked) !== undefined ? { locked: layer.locked } : {}),
        ...(num(layer.opacity, 0, 1) !== undefined ? { opacity: num(layer.opacity, 0, 1) } : {}),
        ...(inList(layer.blend, BLEND_MODES) ? { blend: layer.blend } : {}),
      }
    }
    if (Object.keys(normalized).length) patch.layers = normalized
  }

  if (Array.isArray(root.layerOrder)) {
    const order = root.layerOrder.filter((id) => DEFAULT_LAYER_ORDER.includes(id))
    if (order.length) {
      for (const id of DEFAULT_LAYER_ORDER) if (!order.includes(id)) order.push(id)
      patch.layerOrder = order
    }
  }

  return patch
}

const STOP_WORDS = new Set([
  'сделай',
  'сделать',
  'нужно',
  'нужен',
  'хочу',
  'видео',
  'обложк',
  'обложку',
  'обложка',
  'для',
  'про',
  'как',
  'что',
  'это',
  'мне',
  'чтобы',
  'добавь',
  'добавить',
  'текст',
  'фон',
  'цвет',
  'цвета',
  'яркую',
  'яркий',
  'тёмный',
  'темный',
  'большими',
  'большой',
  'буквами',
])

function extractTitle(prompt) {
  const quoted = prompt.match(/[«"“']([^»"”']{2,60})[»"”']/)
  if (quoted) return quoted[1].trim().slice(0, 64)
  const words = prompt
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 3 && !STOP_WORDS.has(word.toLowerCase()))
    .slice(0, 5)
  if (!words.length) return 'НОВОЕ ВИДЕО'
  return words.join(' ').toUpperCase().slice(0, 64)
}

function colorFromPrompt(prompt) {
  const rules = [
    [/жёлт|желт|yellow/i, '#FFE500'],
    [/красн|red/i, '#FF3B30'],
    [/зелён|зелен|green|lime/i, '#B6FF3B'],
    [/син|голуб|blue|cyan/i, '#4CC9FF'],
    [/бел|white/i, '#FFFFFF'],
    [/чёрн|черн|black/i, '#17140F'],
    [/оранж|orange/i, '#FF8A00'],
    [/розов|pink/i, '#FF4FA3'],
    [/фиолет|purple|violet/i, '#B388FF'],
    [/бирюз|teal|mint/i, '#3BFFD2'],
  ]
  return rules.find(([pattern]) => pattern.test(prompt))?.[1]
}

/**
 * Демо-план без сети: полезен, пока прокси не подключён, и как офлайн-фолбэк.
 * Он не выдаёт себя за нейросеть — в интерфейсе показывается источник «demo».
 */
export function buildLocalPlan(prompt) {
  const text = String(prompt || '').toLowerCase()
  const plan = {
    title: extractTitle(prompt),
    subtitle: 'Собрано в CoverCraft',
    look: 'youtube',
    font: 'unbounded',
    effect: 'outline',
    position: 'bottom',
    align: 'left',
    frame: 'none',
    temp: 0.05,
    brightness: 1.04,
    contrast: 1.18,
    saturation: 1.24,
    darken: 0.48,
    vignette: 0.26,
    grain: 0.04,
    strokeWidth: 8,
    strokeColor: '#0C0A08',
    shadowBlur: 0,
    glowBlur: 0,
    letterSpacing: -1,
    titleSize: 1.06,
  }
  let rationale = 'Локальный демо-план по ключевым словам.'

  if (/shorts|tiktok|вертикал|9:16|рилс|reels/i.test(text)) {
    plan.format = 'vertical'
    plan.titleSize = 1.12
    rationale += ' Выбран вертикальный формат 9:16.'
  }
  if (/youtube|ютуб|превью|ctr|клик/i.test(text)) {
    plan.look = 'youtube'
    plan.format = plan.format || 'wide'
    rationale += ' Усилен контраст под превью YouTube.'
  }
  if (/кино|film|документ|атмосфер/i.test(text)) {
    plan.look = 'cinema'
    plan.effect = 'plate'
    plan.font = 'oswald'
    plan.titleColor = '#FBF7EF'
    plan.strokeWidth = 0
    plan.vignette = 0.44
    plan.grain = 0.14
    rationale += ' Добавлена кинематографичная цветокоррекция.'
  }
  if (/неон|neon|музык|стрим|кибер|cyber/i.test(text)) {
    plan.look = 'neon'
    plan.effect = 'neon'
    plan.glowBlur = 38
    plan.glowColor = '#FF3D81'
    plan.darken = 0.58
    rationale += ' Включено неоновое свечение.'
  }
  if (/крипт|crypto|биткоин|btc|деньг|заработ|финанс|бизнес/i.test(text)) {
    plan.photo = 'city'
    plan.title = 'КРИПТА ВЗЛЕТАЕТ'
    plan.subtitle = 'Как заработать на рынке 2026'
    plan.look = 'youtube'
    plan.titleColor = '#FFE500'
    plan.fillMode = 'gradient'
    plan.gradientFrom = '#FFE500'
    plan.gradientTo = '#FF8A00'
    plan.gradientAngle = 90
    plan.darken = 0.56
    plan.overlayColor = '#05070C'
    plan.overlayOpacity = 0.2
    plan.effect = 'outline'
    plan.strokeWidth = 9
    plan.titleSize = 1.12
    rationale = 'Тёмный город, жёлто-оранжевый градиент и крупный заголовок под CTR.'
  } else if (/фитнес|спорт|трениров|тело|похуд|качал/i.test(text)) {
    plan.photo = 'portrait'
    plan.title = 'ТЕЛО ЗА 30 ДНЕЙ'
    plan.subtitle = 'Без спортзала и диет'
    plan.titleColor = '#B6FF3B'
    plan.effect = 'outline'
    plan.strokeWidth = 9
    plan.darken = 0.44
    rationale = 'Портрет, кислотный акцент и крупная обводка для спортивной темы.'
  } else if (/нейросет|искусственн|\bии\b|\bai\b|gpt|chatgpt/i.test(text)) {
    plan.photo = 'city'
    plan.title = 'ИИ МЕНЯЕТ ВСЁ'
    plan.subtitle = 'Что будет с вашей профессией'
    plan.look = 'neon'
    plan.effect = 'neon'
    plan.titleColor = '#D9F7FF'
    plan.glowColor = '#4CC9FF'
    plan.glowBlur = 38
    plan.darken = 0.56
    rationale = 'Холодный неон, город и технологичный заголовок.'
  } else if (/путеш|горы|дорог|travel|природ|лес/i.test(text)) {
    plan.photo = /лес|forest/i.test(text) ? 'forest' : 'mountains'
    plan.look = 'cinema'
    plan.font = 'playfair'
    plan.effect = 'shadow'
    plan.title = 'ТИХАЯ ДОРОГА'
    plan.subtitle = 'Дневник одного путешествия'
    plan.titleColor = '#F7F2E7'
    plan.strokeWidth = 0
    plan.shadowBlur = 24
    plan.temp = 0.18
    plan.vignette = 0.38
    plan.grain = 0.1
    rationale = 'Тёплый кинематографичный кадр и антиква для истории о путешествии.'
  } else if (/собак|кот|питом|dog|cat/i.test(text)) {
    plan.photo = 'dog'
    plan.look = 'clean'
    plan.font = 'golos'
    plan.effect = 'shadow'
    plan.title = 'ЛЕТО, ДВОР'
    plan.subtitle = 'Плёнка 400'
    plan.titleColor = '#FFFFFF'
    plan.strokeWidth = 0
    rationale = 'Светлый лайфстайл-кадр с мягкой тенью.'
  }

  const accent = colorFromPrompt(prompt)
  if (accent && !/крипт|фитнес|нейросет|ии|ai/i.test(text)) {
    plan.titleColor = accent
    plan.gradientFrom = accent
  }
  if (/градиент|gradient/i.test(text) && !plan.fillMode) {
    plan.fillMode = 'gradient'
    plan.gradientFrom = accent || '#FFE500'
    plan.gradientTo = '#FF5C00'
  }
  if (/тёмн|темн|черн|ноч|dark/i.test(text)) {
    plan.darken = Math.max(Number(plan.darken || 0), 0.58)
    plan.overlayOpacity = Math.max(Number(plan.overlayOpacity || 0), 0.18)
    plan.overlayColor = '#05070C'
    rationale += ' Добавлено затемнение под светлый текст.'
  }
  if (/ярк|сочн|контраст|vivid|bright/i.test(text)) {
    plan.saturation = 1.36
    plan.contrast = 1.2
    plan.vignette = Math.min(Number(plan.vignette || 0), 0.22)
    rationale += ' Повышены насыщенность и контраст.'
  }
  if (/больш|крупн|жирн|огромн|big|bold/i.test(text)) {
    plan.titleSize = Math.max(Number(plan.titleSize || 1), 1.18)
    plan.font = 'unbounded'
    rationale += ' Увеличен кегль заголовка.'
  }
  if (/по центру|центр|center/i.test(text)) {
    plan.align = 'center'
    plan.position = 'center'
  }
  if (/сверху|top/i.test(text)) plan.position = 'top'
  if (/снизу|bottom/i.test(text)) plan.position = 'bottom'

  return { plan, rationale }
}

export function getEndpoint() {
  try {
    return localStorage.getItem(ENDPOINT_KEY) || DEFAULT_ENDPOINT
  } catch {
    return DEFAULT_ENDPOINT
  }
}

export function saveEndpoint(endpoint) {
  try {
    if (endpoint) localStorage.setItem(ENDPOINT_KEY, endpoint)
    else localStorage.removeItem(ENDPOINT_KEY)
  } catch {
    /* приватный режим */
  }
}

export function normalizeEndpoint(endpoint) {
  const raw = String(endpoint || '').trim()
  if (!raw) return ''
  let value = raw
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`
  try {
    const url = new URL(value)
    if (!url.pathname || url.pathname === '/') url.pathname = '/api/ai'
    url.hash = ''
    return url.toString().replace(/\/$/, '')
  } catch {
    return raw
  }
}

export function adminBaseFromEndpoint(endpoint = getEndpoint()) {
  const normalized = normalizeEndpoint(endpoint)
  if (!normalized) return ''
  try {
    const url = new URL(normalized)
    const base = url.pathname.replace(/\/api\/ai\/?$/, '').replace(/\/$/, '')
    url.pathname = `${base}/api/admin`
    return url.toString().replace(/\/$/, '')
  } catch {
    return ''
  }
}

export function getInviteCode() {
  try {
    return localStorage.getItem(CODE_KEY) || ''
  } catch {
    return ''
  }
}

const CODE_SHAPE = /^CC-[A-Z0-9]{4}-[A-Z0-9]{4}$/

/**
 * Приводит любой ввод к каноническому виду CC-XXXX-XXXX.
 * Понимает вставку в нижнем регистре, с пробелами, без дефисов и без префикса CC.
 */
export function normalizeInviteCode(value) {
  let raw = String(value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
  if (!raw) return ''
  if (raw.length === 10 && raw.startsWith('CC')) raw = raw.slice(2)
  if (raw.length >= 8) {
    const core = raw.slice(0, 8)
    return `CC-${core.slice(0, 4)}-${core.slice(4, 8)}`
  }
  return String(value || '').trim().toUpperCase()
}

export function isValidInviteCode(value) {
  return CODE_SHAPE.test(normalizeInviteCode(value))
}

export function saveInviteCode(code) {
  try {
    const normalized = normalizeInviteCode(code)
    if (normalized) localStorage.setItem(CODE_KEY, normalized)
    else localStorage.removeItem(CODE_KEY)
  } catch {
    /* приватный режим */
  }
}

export function friendlyAiError(status, message) {
  if (message) return message
  if (status === 401) return 'Инвайт-код не найден. Проверьте код доступа.'
  if (status === 403) return 'Код заблокирован или уже исчерпал лимит.'
  if (status === 429) return 'Слишком много запросов. Подождите минуту и попробуйте снова.'
  if (status === 500) return 'Прокси не настроен: проверьте ключ API и переменные окружения.'
  return `Сервис ответил ошибкой ${status}. Попробуйте ещё раз.`
}

export async function requestAiPlan(prompt, { code, endpoint, format } = {}) {
  const url = normalizeEndpoint(endpoint)
  if (!url) throw new Error('Не задан адрес прокси.')
  let lastError
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await postAiOnce(url, prompt, code, format)
    } catch (error) {
      lastError = error
      if (!error?.retryable || attempt > 0) break
      await delay(AI_RETRY_DELAY_MS)
    }
  }
  throw lastError || new Error('Не удалось получить ответ ИИ.')
}

const AI_TIMEOUT_MS = 60000
const AI_RETRY_DELAY_MS = 600

function delay(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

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

async function postAiOnce(url, prompt, code, format) {
  let response
  try {
    response = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Invite-Code': normalizeInviteCode(code),
        },
        body: JSON.stringify({ prompt, format }),
      },
      AI_TIMEOUT_MS,
    )
  } catch (networkError) {
    const error = new Error(
      networkError?.name === 'AbortError'
        ? 'Прокси не ответил за минуту. Проверьте соединение и попробуйте снова.'
        : 'Не удалось связаться с прокси. Проверьте интернет и адрес Worker.',
    )
    error.retryable = true
    throw error
  }

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(friendlyAiError(response.status, data.error))
    error.status = response.status
    error.retryable = response.status >= 500 || response.status === 408
    throw error
  }
  if (!data.plan || typeof data.plan !== 'object') {
    const error = new Error('Модель вернула ответ без плана. Попробуйте ещё раз.')
    error.retryable = true
    throw error
  }
  return {
    plan: data.plan,
    rationale: data.rationale || data.plan.rationale || '',
    remaining: data.remaining,
    limit: data.limit,
    source: data.source || 'ai',
    model: data.model || '',
    warning: data.warning || '',
  }
}
