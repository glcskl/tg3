export const EDITOR_SCHEMA = {
  format: ['wide', 'vertical'],
  photos: ['mountains', 'portrait', 'city', 'forest', 'dog'],
  presets: ['quiet', 'loud', 'film', 'polaroid', 'night', 'poster'],
  looks: ['none', 'youtube', 'cinema', 'neon', 'clean'],
  fonts: ['playfair', 'unbounded', 'oswald', 'cormorant', 'golos'],
  effects: ['shadow', 'outline', 'plate', 'neon', 'auto', 'flat'],
  positions: ['top', 'center', 'bottom'],
  aligns: ['left', 'center', 'right'],
  frames: ['none', 'bars', 'polaroid'],
  guides: ['none', 'thirds', 'center', 'youtube', 'shorts', 'tiktok'],
  blends: [
    'normal',
    'multiply',
    'screen',
    'overlay',
    'soft-light',
    'hard-light',
    'color-dodge',
    'color-burn',
    'difference',
  ],
  ranges: {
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
    strokeWidth: [0, 16],
    shadowBlur: [0, 60],
    glowBlur: [0, 80],
    overlayOpacity: [0, 0.8],
  },
}

export const PLAN_EXAMPLE = {
  title: 'КРИПТА ВЗЛЕТАЕТ',
  subtitle: 'Как заработать на рынке 2026',
  format: 'wide',
  photo: 'city',
  preset: 'night',
  look: 'youtube',
  font: 'unbounded',
  effect: 'outline',
  position: 'bottom',
  align: 'left',
  frame: 'none',
  guide: 'youtube',
  titleColor: '#FFE500',
  subtitleColor: '#FFF7D6',
  fillMode: 'gradient',
  gradient: { from: '#FFE500', to: '#FF8A00', angle: 90 },
  stroke: { width: 9, color: '#0C0A08' },
  shadow: { blur: 0, opacity: 0, offsetX: 0, offsetY: 0, color: '#080705' },
  glow: { blur: 0, opacity: 0, color: '#FF3D81' },
  letterSpacing: -1,
  rotation: 0,
  titleSize: 1.12,
  lineHeight: 1.05,
  temp: 0.04,
  brightness: 1.04,
  contrast: 1.2,
  saturation: 1.28,
  hue: -4,
  blur: 0,
  vignette: 0.24,
  grain: 0.04,
  darken: 0.56,
  zoom: 1,
  overlay: { color: '#05070C', opacity: 0.2, blend: 'multiply' },
  layers: {
    background: { visible: true, locked: false, opacity: 1, blend: 'normal' },
    overlay: { visible: true, locked: false, opacity: 1, blend: 'normal' },
    title: { visible: true, locked: false, opacity: 1, blend: 'normal' },
    subtitle: { visible: true, locked: false, opacity: 1, blend: 'normal' },
  },
  layerOrder: ['background', 'overlay', 'title', 'subtitle'],
  rationale: 'Тёмный город, жёлто-оранжевый градиент и крупный заголовок под CTR.',
}

export function buildSystemPrompt() {
  return `Ты — CoverCraft Planner, дизайн-ассистент редактора обложек для видео.
Твоя задача: превратить текстовый запрос пользователя в JSON-план настроек редактора.
Ты НЕ генерируешь изображение, не описываешь картинку и не пишешь код. Только JSON.

Верни ровно один JSON-объект без markdown, без комментариев и без текста вокруг.
Схема (все поля необязательны, кроме title):
{
  "title": string (2–64 символа, главный текст),
  "subtitle": string (до 48 символов),
  "format": "wide" | "vertical",
  "photo": "mountains" | "portrait" | "city" | "forest" | "dog",
  "preset": "quiet" | "loud" | "film" | "polaroid" | "night" | "poster",
  "look": "none" | "youtube" | "cinema" | "neon" | "clean",
  "font": "playfair" | "unbounded" | "oswald" | "cormorant" | "golos",
  "effect": "shadow" | "outline" | "plate" | "neon" | "auto" | "flat",
  "position": "top" | "center" | "bottom",
  "align": "left" | "center" | "right",
  "frame": "none" | "bars" | "polaroid",
  "guide": "none" | "thirds" | "center" | "youtube" | "shorts" | "tiktok",
  "titleColor": "#RRGGBB",
  "subtitleColor": "#RRGGBB",
  "fillMode": "solid" | "gradient",
  "gradient": { "from": "#RRGGBB", "to": "#RRGGBB", "angle": 0–360 },
  "stroke": { "width": 0–16, "color": "#RRGGBB" },
  "shadow": { "blur": 0–60, "opacity": 0–1, "offsetX": -20–20, "offsetY": -20–20, "color": "#RRGGBB" },
  "glow": { "blur": 0–80, "opacity": 0–1, "color": "#RRGGBB" },
  "letterSpacing": -3–14,
  "rotation": -15–15,
  "titleSize": 0.6–1.6,
  "lineHeight": 0.9–1.4,
  "temp": -0.6–0.6,
  "brightness": 0.7–1.3,
  "contrast": 0.7–1.4,
  "saturation": 0–1.6,
  "hue": -180–180,
  "blur": 0–12,
  "vignette": 0–0.9,
  "grain": 0–0.4,
  "darken": 0–0.8,
  "zoom": 1–1.5,
  "overlay": { "color": "#RRGGBB", "opacity": 0–0.8, "blend": "normal|multiply|screen|overlay|soft-light|hard-light|color-dodge|color-burn|difference" },
  "layers": {
    "background": { "visible": true, "locked": false, "opacity": 0–1, "blend": "..." },
    "overlay": { ... },
    "title": { ... },
    "subtitle": { ... }
  },
  "layerOrder": ["background", "overlay", "title", "subtitle"],
  "rationale": string (1–2 предложения по-русски)
}

Правила дизайна:
- Заголовок — короткий, ударный, 2–5 слов. Если пользователь дал текст в кавычках — используй его.
- Подзаголовок добавляет контекст, но не повторяет заголовок.
- Для YouTube/CTR: look "youtube", высокий contrast/saturation, крупный titleSize, обводка или градиент, затемнение под текстом.
- Для кино/документалки: look "cinema", приглушённая saturation, виньетка, зерно, антиква или Oswald.
- Для Shorts/TikTok: format "vertical", крупный текст, safe zone, нижняя треть.
- Для неона/музыки/стримов: look "neon", glow, тёмный overlay, холодные тени.
- Тёмный фон под светлым текстом: darken 0.5–0.65 и/или overlay.
- Не ставь одновременно огромную обводку, огромную тень и огромное свечение: выбери один акцент.
- Цвета текста должны контрастировать с фоном. Не используй тёмный текст на тёмном фоне.
- Не добавляй поля вне схемы. Если сомневаешься — используй безопасные значения.

Пример формы ответа:
${JSON.stringify(PLAN_EXAMPLE)}`
}

/* ------------------------------------------------------------------ */
/* Санитайзер плана: превращает любой ответ модели в валидные настройки */
/* ------------------------------------------------------------------ */

const LAYER_IDS = ['background', 'overlay', 'title', 'subtitle']

const EFFECT_ALIASES = {
  glow: 'neon',
  light: 'neon',
  shine: 'neon',
  luminescence: 'neon',
  'drop-shadow': 'shadow',
  dropshadow: 'shadow',
  stroke: 'outline',
  'text-outline': 'outline',
  border: 'outline',
  box: 'plate',
  banner: 'plate',
  label: 'plate',
  none: 'flat',
  'no-effect': 'flat',
  clean: 'flat',
  plain: 'flat',
}

const NUMBER_RANGES = {
  ...EDITOR_SCHEMA.ranges,
  shadowOffsetX: [-20, 20],
  shadowOffsetY: [-20, 20],
  shadowOpacity: [0, 1],
  glowOpacity: [0, 1],
  subtitleOpacity: [0, 1],
  gradientAngle: [0, 360],
}

const COLOR_FIELDS = [
  'titleColor',
  'subtitleColor',
  'strokeColor',
  'shadowColor',
  'glowColor',
  'gradientFrom',
  'gradientTo',
  'overlayColor',
]

function asObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function clampNumber(value, min, max) {
  const number = Number(value)
  if (!Number.isFinite(number)) return undefined
  return Math.min(max, Math.max(min, number))
}

function clampString(value, max) {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, max)
}

function normalizeColor(value) {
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
  return full ? `#${full[1].toUpperCase()}` : undefined
}

function pickEnum(value, allowed, aliases = {}) {
  if (typeof value !== 'string') return undefined
  const key = value.trim().toLowerCase()
  if (!key) return undefined
  const mapped = aliases[key] || key
  return allowed.includes(mapped) ? mapped : undefined
}

function deriveTitle(prompt) {
  const words = String(prompt || '')
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2)
    .slice(0, 5)
  return (words.join(' ') || 'НОВОЕ ВИДЕО').toUpperCase().slice(0, 64)
}

/**
 * Никогда не выбрасывает: чинит алиасы («glow» → «neon»), отбрасывает
 * неизвестные поля и зажимает числа в допустимые диапазоны.
 */
export function sanitizePlan(raw, prompt, format) {
  const source = asObject(raw)
  const plan = {}

  const enums = [
    ['format', EDITOR_SCHEMA.format],
    ['photo', EDITOR_SCHEMA.photos],
    ['preset', EDITOR_SCHEMA.presets],
    ['look', EDITOR_SCHEMA.looks],
    ['font', EDITOR_SCHEMA.fonts],
    ['position', EDITOR_SCHEMA.positions],
    ['align', EDITOR_SCHEMA.aligns],
    ['frame', EDITOR_SCHEMA.frames],
    ['guide', EDITOR_SCHEMA.guides],
  ]
  for (const [key, allowed] of enums) {
    const value = pickEnum(source[key], allowed)
    if (value) plan[key] = value
  }
  const effect = pickEnum(source.effect, EDITOR_SCHEMA.effects, EFFECT_ALIASES)
  if (effect) plan.effect = effect
  plan.format = plan.format || (format === 'vertical' ? 'vertical' : 'wide')

  plan.title = clampString(source.title, 64) || deriveTitle(prompt)
  const subtitle = clampString(source.subtitle, 48)
  if (subtitle) plan.subtitle = subtitle

  for (const [key, [min, max]] of Object.entries(NUMBER_RANGES)) {
    const value = clampNumber(source[key], min, max)
    if (value !== undefined) plan[key] = value
  }

  for (const key of COLOR_FIELDS) {
    const value = normalizeColor(source[key])
    if (value) plan[key] = value
  }

  if (source.fillMode === 'gradient' || source.fillMode === 'solid') plan.fillMode = source.fillMode

  const gradient = asObject(source.gradient)
  if (Object.keys(gradient).length) {
    plan.fillMode = gradient.enabled === false ? 'solid' : 'gradient'
    const from = normalizeColor(gradient.from ?? gradient.start)
    const to = normalizeColor(gradient.to ?? gradient.end)
    const angle = clampNumber(gradient.angle, 0, 360)
    if (from) plan.gradientFrom = from
    if (to) plan.gradientTo = to
    if (angle !== undefined) plan.gradientAngle = angle
  }

  const stroke = asObject(source.stroke)
  if (Object.keys(stroke).length) {
    const width = clampNumber(stroke.width ?? stroke.strokeWidth, 0, 16)
    const strokeColor = normalizeColor(stroke.color ?? stroke.strokeColor)
    if (width !== undefined) plan.strokeWidth = width
    if (strokeColor) plan.strokeColor = strokeColor
  }

  const shadow = asObject(source.shadow)
  if (Object.keys(shadow).length) {
    const blur = clampNumber(shadow.blur ?? shadow.shadowBlur, 0, 60)
    const offsetX = clampNumber(shadow.offsetX ?? shadow.x, -20, 20)
    const offsetY = clampNumber(shadow.offsetY ?? shadow.y, -20, 20)
    const opacity = clampNumber(shadow.opacity, 0, 1)
    const shadowColor = normalizeColor(shadow.color)
    if (blur !== undefined) plan.shadowBlur = blur
    if (offsetX !== undefined) plan.shadowOffsetX = offsetX
    if (offsetY !== undefined) plan.shadowOffsetY = offsetY
    if (opacity !== undefined) plan.shadowOpacity = opacity
    if (shadowColor) plan.shadowColor = shadowColor
  }

  const glow = asObject(source.glow)
  if (Object.keys(glow).length) {
    const blur = clampNumber(glow.blur ?? glow.glowBlur, 0, 80)
    const opacity = clampNumber(glow.opacity, 0, 1)
    const glowColor = normalizeColor(glow.color)
    if (blur !== undefined) plan.glowBlur = blur
    if (opacity !== undefined) plan.glowOpacity = opacity
    if (glowColor) plan.glowColor = glowColor
  }

  const overlay = asObject(source.overlay)
  if (Object.keys(overlay).length) {
    const overlayColor = normalizeColor(overlay.color)
    const opacity = clampNumber(overlay.opacity, 0, 0.8)
    if (overlayColor) plan.overlayColor = overlayColor
    if (opacity !== undefined) plan.overlayOpacity = opacity
    const blend = pickEnum(overlay.blend, EDITOR_SCHEMA.blends)
    if (blend) {
      plan.layers = { ...(plan.layers || {}), overlay: { ...(plan.layers?.overlay || {}), blend } }
    }
  }

  const layers = asObject(source.layers)
  if (Object.keys(layers).length) {
    const normalized = { ...(plan.layers || {}) }
    for (const id of LAYER_IDS) {
      const layer = asObject(layers[id])
      if (!Object.keys(layer).length) continue
      const entry = { ...(normalized[id] || {}) }
      if (typeof layer.visible === 'boolean') entry.visible = layer.visible
      if (typeof layer.locked === 'boolean') entry.locked = layer.locked
      const opacity = clampNumber(layer.opacity, 0, 1)
      if (opacity !== undefined) entry.opacity = opacity
      const blend = pickEnum(layer.blend, EDITOR_SCHEMA.blends)
      if (blend) entry.blend = blend
      if (Object.keys(entry).length) normalized[id] = entry
    }
    if (Object.keys(normalized).length) plan.layers = normalized
  }

  if (Array.isArray(source.layerOrder)) {
    const order = source.layerOrder.filter((id) => LAYER_IDS.includes(id))
    if (order.length) {
      for (const id of LAYER_IDS) if (!order.includes(id)) order.push(id)
      plan.layerOrder = order
    }
  }

  plan.rationale = clampString(source.rationale, 240)
  return plan
}

/**
 * Офлайн-план на случай, когда провайдер недоступен. Без сети, без ключей.
 * Гарантирует, что /api/ai вернёт рабочий результат даже при сбое LLM.
 */
export function buildFallbackPlan(prompt, format) {
  const text = String(prompt || '').toLowerCase()
  const plan = {
    title: deriveTitle(prompt),
    subtitle: 'Собрано в CoverCraft',
    format: format === 'vertical' ? 'vertical' : 'wide',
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
    titleSize: 1.06,
    letterSpacing: -1,
  }
  let rationale = 'Локальный план по ключевым словам.'

  if (/кино|film|документ|атмосфер/i.test(text)) {
    Object.assign(plan, {
      look: 'cinema',
      effect: 'plate',
      font: 'oswald',
      titleColor: '#FBF7EF',
      strokeWidth: 0,
      vignette: 0.44,
      grain: 0.14,
    })
    rationale += ' Кинематографичная коррекция.'
  }
  if (/неон|neon|музык|стрим|кибер|cyber/i.test(text)) {
    Object.assign(plan, {
      look: 'neon',
      effect: 'neon',
      glowBlur: 38,
      glowColor: '#FF3D81',
      darken: 0.58,
    })
    rationale += ' Неоновое свечение.'
  }
  if (/крипт|crypto|биткоин|деньг|заработ|финанс/i.test(text)) {
    Object.assign(plan, {
      photo: 'city',
      title: 'КРИПТА ВЗЛЕТАЕТ',
      subtitle: 'Как заработать на рынке 2026',
      look: 'youtube',
      titleColor: '#FFE500',
      fillMode: 'gradient',
      gradientFrom: '#FFE500',
      gradientTo: '#FF8A00',
      gradientAngle: 90,
      darken: 0.56,
      strokeWidth: 9,
      titleSize: 1.12,
    })
    rationale = 'Тёмный город, жёлто-оранжевый градиент и крупный заголовок под CTR.'
  } else if (/фитнес|спорт|трениров|тело|похуд/i.test(text)) {
    Object.assign(plan, {
      photo: 'portrait',
      title: 'ТЕЛО ЗА 30 ДНЕЙ',
      subtitle: 'Без спортзала и диет',
      titleColor: '#B6FF3B',
      strokeWidth: 9,
      darken: 0.44,
    })
    rationale = 'Портрет, кислотный акцент и крупная обводка.'
  } else if (/нейросет|искусственн|\bии\b|\bai\b|gpt/i.test(text)) {
    Object.assign(plan, {
      photo: 'city',
      title: 'ИИ МЕНЯЕТ ВСЁ',
      subtitle: 'Что будет с вашей профессией',
      look: 'neon',
      effect: 'neon',
      titleColor: '#D9F7FF',
      glowColor: '#4CC9FF',
      glowBlur: 38,
      darken: 0.56,
    })
    rationale = 'Холодный неон, город и технологичный заголовок.'
  } else if (/путеш|горы|дорог|travel|природ|лес/i.test(text)) {
    Object.assign(plan, {
      photo: /лес|forest/i.test(text) ? 'forest' : 'mountains',
      look: 'cinema',
      font: 'playfair',
      effect: 'shadow',
      title: 'ТИХАЯ ДОРОГА',
      subtitle: 'Дневник одного путешествия',
      titleColor: '#F7F2E7',
      strokeWidth: 0,
      shadowBlur: 24,
      temp: 0.18,
      vignette: 0.38,
      grain: 0.1,
    })
    rationale = 'Тёплый кинематографичный кадр и антиква.'
  } else if (/собак|кот|питом|dog|cat/i.test(text)) {
    Object.assign(plan, {
      photo: 'dog',
      look: 'clean',
      font: 'golos',
      effect: 'shadow',
      title: 'ЛЕТО, ДВОР',
      subtitle: 'Плёнка 400',
      titleColor: '#FFFFFF',
      strokeWidth: 0,
    })
    rationale = 'Светлый лайфстайл-кадр с мягкой тенью.'
  }

  if (/тёмн|темн|черн|ноч|dark/i.test(text)) {
    plan.darken = Math.max(Number(plan.darken || 0), 0.58)
  }
  if (/ярк|сочн|контраст|vivid|bright/i.test(text)) {
    plan.saturation = 1.36
    plan.contrast = 1.2
  }
  if (/больш|крупн|жирн|огромн|big|bold/i.test(text)) {
    plan.titleSize = Math.max(Number(plan.titleSize || 1), 1.18)
    plan.font = 'unbounded'
  }
  if (/центр|center/i.test(text)) {
    plan.align = 'center'
    plan.position = 'center'
  }

  return { ...plan, rationale }
}
