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
