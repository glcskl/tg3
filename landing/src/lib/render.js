import { BLEND_MODES, DEFAULT_LAYER_ORDER, FONTS, formatOf, layerOf } from './presets.js'

const INK = '#17140F'
const PAPER = '#F7F2E7'

const STACKS = Object.fromEntries(
  FONTS.map((font) => [font.id, `'${font.family}', ${font.fallback || 'system-ui, sans-serif'}`]),
)
const WEIGHTS = Object.fromEntries(FONTS.map((font) => [font.id, font.weight]))

const scratch = document.createElement('canvas')
scratch.width = 64
scratch.height = 36
const sctx = scratch.getContext('2d', { willReadFrequently: true })

const grainCanvas = document.createElement('canvas')
grainCanvas.width = 180
grainCanvas.height = 180
buildGrain()

function buildGrain() {
  const ctx = grainCanvas.getContext('2d')
  const image = ctx.createImageData(grainCanvas.width, grainCanvas.height)
  let seed = 20260908
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
  for (let i = 0; i < image.data.length; i += 4) {
    const value = Math.round(rand() * 255)
    image.data[i] = value
    image.data[i + 1] = value
    image.data[i + 2] = value
    image.data[i + 3] = 255
  }
  ctx.putImageData(image, 0, 0)
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Не удалось загрузить изображение'))
    img.src = src
  })
}

export function fontStack(id) {
  return STACKS[id] || STACKS.playfair
}

export function fontString(id, size) {
  return `${WEIGHTS[id] || 600} ${size}px ${fontStack(id)}`
}

let warmPromise = null

export function warmFonts() {
  if (warmPromise) return warmPromise
  if (!document.fonts) {
    warmPromise = Promise.resolve()
    return warmPromise
  }
  const jobs = []
  for (const id of Object.keys(STACKS)) {
    jobs.push(document.fonts.load(fontString(id, 100), 'АБВ abc 123'))
  }
  jobs.push(document.fonts.load('500 20px "JetBrains Mono"', 'COVERCRAFT 01'))
  jobs.push(document.fonts.load('400 20px "Golos Text"', 'Обложка'))
  warmPromise = Promise.all(jobs)
    .catch(() => {
      /* шрифт не загрузился — останутся системные */
    })
    .then(() => {
      warmPromise = Promise.resolve()
    })
  return warmPromise
}

export function hexToRgb(color) {
  if (!color) return { r: 247, g: 242, b: 231 }
  const value = String(color).trim()
  const short = value.match(/^#([0-9a-f]{3})$/i)
  if (short) {
    const [r, g, b] = short[1].split('').map((char) => parseInt(`${char}${char}`, 16))
    return { r, g, b }
  }
  const full = value.match(/^#([0-9a-f]{6})$/i)
  if (full) {
    return {
      r: parseInt(full[1].slice(0, 2), 16),
      g: parseInt(full[1].slice(2, 4), 16),
      b: parseInt(full[1].slice(4, 6), 16),
    }
  }
  const rgb = value.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i)
  if (rgb) return { r: Number(rgb[1]), g: Number(rgb[2]), b: Number(rgb[3]) }
  return { r: 247, g: 242, b: 231 }
}

export function rgba(color, alpha = 1) {
  const { r, g, b } = hexToRgb(color)
  return `rgba(${r},${g},${b},${clamp(Number(alpha), 0, 1)})`
}

function colorLumaOf(color) {
  const { r, g, b } = hexToRgb(color)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Толщина полосы киножурнала: доля высоты холста. */
const barHeight = (H) => Math.round(H * 0.1444)

function frameInsets(frame, W, H) {
  if (frame === 'polaroid') {
    const side = Math.round(Math.min(W, H) * 0.047)
    return { top: side, right: side, bottom: Math.round(H * 0.203), left: side }
  }
  return { top: 0, right: 0, bottom: 0, left: 0 }
}

function drawCover(ctx, img, rect, zoom = 1) {
  const scale = Math.max(rect.w / img.naturalWidth, rect.h / img.naturalHeight) * zoom
  const w = img.naturalWidth * scale
  const h = img.naturalHeight * scale
  ctx.drawImage(img, rect.x + (rect.w - w) / 2, rect.y + (rect.h - h) / 2, w, h)
}

function applyFilter(ctx, s, W) {
  const scale = W / 1280
  const parts = [
    `brightness(${Number(s.brightness ?? 1).toFixed(3)})`,
    `contrast(${Number(s.contrast ?? 1).toFixed(3)})`,
    `saturate(${Number(s.saturation ?? 1).toFixed(3)})`,
  ]
  const hue = Number(s.hue || 0)
  if (hue) parts.push(`hue-rotate(${hue.toFixed(1)}deg)`)
  const blur = Number(s.blur || 0) * Math.max(0.5, scale)
  if (blur > 0.05) parts.push(`blur(${blur.toFixed(2)}px)`)
  ctx.filter = parts.join(' ')
}

function overlayTemperature(ctx, rect, temp) {
  if (!temp) return
  ctx.save()
  ctx.globalCompositeOperation = 'soft-light'
  ctx.globalAlpha = Math.min(0.9, Math.abs(temp))
  ctx.fillStyle = temp > 0 ? '#FF9B4A' : '#4C7DFF'
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h)
  ctx.restore()
}

function overlayShade(ctx, rect, s) {
  const amount = Number(s.darken || 0)
  if (amount <= 0.001) return
  ctx.save()
  const vertical = s.position === 'top' ? 0 : s.position === 'center' ? 0.5 : 1
  const g = ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.h)
  if (vertical === 0) {
    g.addColorStop(0, `rgba(10,9,7,${amount})`)
    g.addColorStop(0.55, 'rgba(10,9,7,0)')
  } else if (vertical === 1) {
    g.addColorStop(0.42, 'rgba(10,9,7,0)')
    g.addColorStop(1, `rgba(10,9,7,${amount})`)
  } else {
    g.addColorStop(0, 'rgba(10,9,7,0)')
    g.addColorStop(0.5, `rgba(10,9,7,${amount})`)
    g.addColorStop(1, 'rgba(10,9,7,0)')
  }
  ctx.fillStyle = g
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h)
  ctx.restore()
}

function overlayVignette(ctx, rect, amount) {
  const value = Number(amount || 0)
  if (value <= 0.001) return
  ctx.save()
  const radius = Math.hypot(rect.w, rect.h) * 0.58
  const gradient = ctx.createRadialGradient(
    rect.x + rect.w / 2,
    rect.y + rect.h / 2,
    radius * 0.28,
    rect.x + rect.w / 2,
    rect.y + rect.h / 2,
    radius,
  )
  gradient.addColorStop(0, 'rgba(8,7,5,0)')
  gradient.addColorStop(0.65, `rgba(8,7,5,${value * 0.32})`)
  gradient.addColorStop(1, `rgba(8,7,5,${value})`)
  ctx.fillStyle = gradient
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h)
  ctx.restore()
}

function overlayGrain(ctx, rect, amount) {
  const value = Number(amount || 0)
  if (value <= 0.001) return
  ctx.save()
  ctx.globalAlpha = Math.min(0.55, value)
  ctx.globalCompositeOperation = 'soft-light'
  const pattern = ctx.createPattern(grainCanvas, 'repeat')
  if (pattern) {
    ctx.fillStyle = pattern
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h)
  }
  ctx.restore()
}

function sampleLuma(ctx, rect) {
  sctx.clearRect(0, 0, 64, 36)
  sctx.drawImage(ctx.canvas, rect.x, rect.y, rect.w, rect.h, 0, 0, 64, 36)
  let data
  try {
    data = sctx.getImageData(0, 0, 64, 36).data
  } catch {
    return 128
  }
  let sum = 0
  let n = 0
  for (let i = 0; i < data.length; i += 4) {
    sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
    n += 1
  }
  return n ? sum / n : 128
}

function wrapLines(ctx, text, maxWidth) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const lines = []
  let current = words[0]
  for (let i = 1; i < words.length; i += 1) {
    const next = `${current} ${words[i]}`
    if (ctx.measureText(next).width <= maxWidth) current = next
    else {
      lines.push(current)
      current = words[i]
    }
  }
  lines.push(current)
  return lines
}

function baseSize(title, frame, W, H) {
  const len = (title || '').trim().length
  let size = 108
  if (len > 14) size = 96
  if (len > 22) size = 84
  if (len > 32) size = 72
  if (len > 44) size = 62
  if (len > 58) size = 54
  size *= W / 1280
  if (H > W) size *= 1.15
  if (frame === 'polaroid') size *= 0.66
  if (frame === 'bars') size *= 0.58
  return Math.round(size)
}

function textArea(s, insets, W, H) {
  if (s.frame === 'polaroid') {
    const padX = Math.round(W * 0.0531)
    return {
      x: padX,
      y: H - insets.bottom + Math.round(H * 0.025),
      w: W - padX * 2,
      h: insets.bottom - Math.round(H * 0.0611),
    }
  }
  if (s.frame === 'bars') {
    const barH = barHeight(H)
    return {
      x: Math.round(W * 0.0563),
      y: s.position === 'top' ? Math.round(H * 0.0306) : H - barH + Math.round(H * 0.0194),
      w: W - Math.round(W * 0.1126),
      h: barH - Math.round(H * 0.0278),
    }
  }
  const mx = Math.round(W * 0.0656)
  const my = Math.round(H * 0.1167)
  return { x: mx, y: my, w: W - mx * 2, h: H - my * 2 }
}

function textZone(s, area, l, imageRect) {
  const h = Math.min(area.h, l.blockH + l.subSize)
  let y = area.y
  if (s.position === 'center') y = area.y + (area.h - l.blockH) / 2
  else if (s.position === 'bottom') y = area.y + area.h - l.blockH
  y = Math.max(imageRect.y, Math.min(y - 8, imageRect.y + imageRect.h - h))
  return {
    x: Math.max(imageRect.x, area.x),
    y,
    w: Math.min(area.w, imageRect.w),
    h: Math.min(h + 16, imageRect.h),
  }
}

function layoutText(ctx, s, area, W, H) {
  const scale = W / 1280
  const step = Math.max(4, Math.round(6 * scale))
  let size = Math.max(18, Math.round(baseSize(s.title, s.frame, W, H) * (s.titleSize || 1)))
  let lines = []
  const maxLines = s.frame === 'none' ? (H > W ? 4 : 3) : H > W ? 3 : 2

  for (let guard = 0; guard < 18; guard += 1) {
    ctx.font = fontString(s.font, size)
    if (ctx.letterSpacing !== undefined) ctx.letterSpacing = `${Number(s.letterSpacing || 0) * scale}px`
    lines = wrapLines(ctx, s.title, area.w)
    if (lines.length <= maxLines || size <= Math.round(34 * scale)) break
    size -= step
  }
  if (!lines.length) lines = ['']

  const lineHeight = size * Number(s.lineHeight || 1.08)
  const subSize = Math.max(18, Math.round(size * 0.32))
  const gap = s.subtitle ? Math.round(subSize * 0.9) : 0
  const blockH = lines.length * lineHeight + (s.subtitle ? gap + subSize : 0)
  return { size, lines, lineHeight, subSize, gap, blockH }
}

function anchorY(s, area, blockH, size) {
  if (s.frame === 'polaroid') return area.y + size * 0.86
  if (s.frame === 'bars') return area.y + (area.h - blockH) / 2 + size * 0.86
  if (s.position === 'top') return area.y + size * 0.86
  if (s.position === 'center') return area.y + (area.h - blockH) / 2 + size * 0.86
  return area.y + area.h - blockH + size * 0.86
}

function anchorXFor(s, area) {
  if (s.align === 'right') return area.x + area.w
  if (s.align === 'center') return area.x + area.w / 2
  return area.x
}

function textWidth(ctx, s, l, W) {
  const scale = W / 1280
  ctx.save()
  ctx.font = fontString(s.font, l.size)
  if (ctx.letterSpacing !== undefined) ctx.letterSpacing = `${Number(s.letterSpacing || 0) * scale}px`
  const width = l.lines.reduce((max, line) => Math.max(max, ctx.measureText(line).width), 0)
  ctx.restore()
  return Math.max(1, width)
}

/** Свободное перетаскивание текста: сдвигаем якорь, но не даём тексту уйти за кадр. */
function applyTextOffset(ctx, s, l, baseArea, W, H) {
  const offX = clamp(Number(s.textOffsetX || 0), -1, 1)
  const offY = clamp(Number(s.textOffsetY || 0), -1, 1)
  if (!offX && !offY) return baseArea

  const area = { ...baseArea }
  const margin = Math.round(Math.min(W, H) * 0.02)

  if (offX) {
    const width = textWidth(ctx, s, l, W)
    const baseX = anchorXFor(s, baseArea)
    const minX =
      s.align === 'left'
        ? margin
        : s.align === 'right'
          ? width + margin
          : width / 2 + margin
    const maxX =
      s.align === 'left'
        ? W - width - margin
        : s.align === 'right'
          ? W - margin
          : W - width / 2 - margin
    const targetX = clamp(baseX + offX * W * 0.45, minX, Math.max(minX, maxX))
    area.x += targetX - baseX
  }

  if (offY) {
    const baseTop = anchorY(s, baseArea, l.blockH, l.size) - l.size * 0.86
    const targetTop = clamp(
      baseTop + offY * H * 0.45,
      margin,
      Math.max(margin, H - l.blockH - margin),
    )
    area.y += targetTop - baseTop
  }

  return area
}

function roundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, h / 2, w / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function drawWatermark(ctx, frame, W, H) {
  const pad = Math.round(Math.min(W, H) * 0.04)
  const size = Math.max(16, Math.round(W * 0.0133))
  ctx.save()
  ctx.font = `500 ${size}px "JetBrains Mono", monospace`
  ctx.fillStyle = 'rgba(23,20,15,0.42)'
  if (frame === 'none') ctx.fillStyle = 'rgba(247,242,231,0.5)'
  ctx.textAlign = 'right'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('COVERCRAFT', W - pad, H - pad)
  ctx.restore()
}

function resolvedFill(s, luma) {
  if (s.fillMode === 'gradient') return s.gradientFrom || '#FFD400'
  if (s.effect === 'auto') return luma < 138 ? PAPER : INK
  return s.titleColor || PAPER
}

function makeGradient(ctx, x, width, baseline, size, s) {
  const angle = (Number(s.gradientAngle || 90) * Math.PI) / 180
  const cx = x + width / 2
  const cy = baseline - size * 0.34
  const dx = (Math.cos(angle) * Math.max(width, 1)) / 2
  const dy = (Math.sin(angle) * size) / 2
  const gradient = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy)
  gradient.addColorStop(0, s.gradientFrom || '#FFD400')
  gradient.addColorStop(1, s.gradientTo || '#FF5C00')
  return gradient
}

function paintLine(ctx, text, x, y, fill, s, W) {
  const scale = Math.max(0.5, W / 1280)
  const glowBlur = s.effect === 'neon' && !s.glowBlur ? 34 : Number(s.glowBlur || 0)
  const shadowBlur = s.effect === 'shadow' && !s.shadowBlur ? 22 : Number(s.shadowBlur || 0)
  const strokeWidth = s.effect === 'outline' && !s.strokeWidth ? 7 : Number(s.strokeWidth || 0)

  ctx.save()
  ctx.font = fontString(s.font, s.fontSize || 64)
  if (ctx.letterSpacing !== undefined) ctx.letterSpacing = `${Number(s.letterSpacing || 0) * scale}px`

  if (glowBlur > 0) {
    ctx.save()
    ctx.shadowColor = rgba(s.glowColor || '#FF7440', clamp(Number(s.glowOpacity ?? 0.9), 0, 1))
    ctx.shadowBlur = glowBlur * scale
    ctx.shadowOffsetX = 0
    ctx.shadowOffsetY = 0
    ctx.fillStyle = fill
    ctx.fillText(text, x, y)
    ctx.restore()
  }

  if (strokeWidth > 0) {
    ctx.save()
    ctx.lineJoin = 'round'
    ctx.miterLimit = 2
    ctx.lineWidth = Math.max(0.6, strokeWidth * scale)
    ctx.strokeStyle = s.strokeColor || '#0C0A08'
    if (shadowBlur > 0) {
      ctx.shadowColor = rgba(s.shadowColor || '#080705', clamp(Number(s.shadowOpacity ?? 0.6), 0, 1))
      ctx.shadowBlur = shadowBlur * scale
      ctx.shadowOffsetX = Number(s.shadowOffsetX || 0) * scale
      ctx.shadowOffsetY = Number(s.shadowOffsetY || 0) * scale
    }
    ctx.strokeText(text, x, y)
    ctx.restore()
  }

  ctx.save()
  if (shadowBlur > 0) {
    ctx.shadowColor = rgba(s.shadowColor || '#080705', clamp(Number(s.shadowOpacity ?? 0.6), 0, 1))
    ctx.shadowBlur = shadowBlur * scale
    ctx.shadowOffsetX = Number(s.shadowOffsetX || 0) * scale
    ctx.shadowOffsetY = Number(s.shadowOffsetY || 0) * scale
  }
  ctx.fillStyle = fill
  ctx.fillText(text, x, y)
  ctx.restore()
  ctx.restore()
}

function drawPlate(ctx, s, l, area, y0, W) {
  ctx.save()
  ctx.font = fontString(s.font, l.size)
  if (ctx.letterSpacing !== undefined) ctx.letterSpacing = `${Number(s.letterSpacing || 0) * (W / 1280)}px`
  const widest = l.lines.reduce((max, line) => Math.max(max, ctx.measureText(line).width), 0)
  const padX = l.size * 0.34
  const padY = l.size * 0.3
  const boxW = Math.min(area.w + padX, widest + padX * 2)
  const boxH = l.blockH + padY * 2
  let boxX = area.x - padX
  if (s.align === 'center') boxX = area.x + area.w / 2 - boxW / 2
  if (s.align === 'right') boxX = area.x + area.w - boxW + padX
  const boxY = y0 - l.size * 0.86 - padY
  ctx.fillStyle = 'rgba(14,12,10,0.66)'
  roundedRect(ctx, boxX, boxY, boxW, boxH, 10)
  ctx.fill()
  ctx.restore()
}

function drawBackground(ctx, s, img, imageRect, W, H) {
  const layer = layerOf(s, 'background')
  if (!layer.visible || layer.opacity <= 0.001) return
  const blend = BLEND_MODES.find((mode) => mode.id === layer.blend)?.value || 'source-over'
  ctx.save()
  ctx.globalAlpha = layer.opacity
  ctx.globalCompositeOperation = blend
  if (img) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(imageRect.x, imageRect.y, imageRect.w, imageRect.h)
    ctx.clip()
    applyFilter(ctx, s, W)
    drawCover(ctx, img, imageRect, Number(s.zoom || 1))
    ctx.filter = 'none'
    overlayTemperature(ctx, imageRect, Number(s.temp || 0))
    overlayShade(ctx, imageRect, s)
    overlayVignette(ctx, imageRect, s.vignette)
    overlayGrain(ctx, imageRect, s.grain)
    ctx.restore()
  } else {
    ctx.fillStyle = '#DED6C6'
    ctx.fillRect(imageRect.x, imageRect.y, imageRect.w, imageRect.h)
  }

  if (s.frame === 'bars') {
    const barH = barHeight(H)
    ctx.fillStyle = '#F7F2E7'
    if (s.position === 'top') ctx.fillRect(0, 0, W, barH)
    else ctx.fillRect(0, H - barH, W, barH)
  }
  ctx.restore()
}

function drawOverlay(ctx, s, W, H) {
  const layer = layerOf(s, 'overlay')
  if (!layer.visible) return
  const amount = Number(s.overlayOpacity || 0) * layer.opacity
  if (amount <= 0.001) return
  ctx.save()
  ctx.globalCompositeOperation =
    BLEND_MODES.find((mode) => mode.id === layer.blend)?.value || 'source-over'
  ctx.globalAlpha = clamp(amount, 0, 1)
  ctx.fillStyle = s.overlayColor || '#000000'
  ctx.fillRect(0, 0, W, H)
  ctx.restore()
}

function drawTitle(ctx, s, l, area, y0, luma, W) {
  const layer = layerOf(s, 'title')
  if (!layer.visible || layer.opacity <= 0.001) return
  const scale = W / 1280
  const fill = resolvedFill(s, luma)
  const blend = BLEND_MODES.find((mode) => mode.id === layer.blend)?.value || 'source-over'
  const anchorX = s.align === 'left' ? area.x : s.align === 'right' ? area.x + area.w : area.x + area.w / 2
  const centerX = area.x + area.w / 2
  const centerY = y0 - l.size * 0.86 + l.blockH / 2

  ctx.save()
  ctx.globalAlpha = layer.opacity
  ctx.globalCompositeOperation = blend
  ctx.textAlign = s.align
  ctx.textBaseline = 'alphabetic'
  if (ctx.letterSpacing !== undefined) ctx.letterSpacing = `${Number(s.letterSpacing || 0) * scale}px`

  if (s.rotation) {
    ctx.translate(centerX, centerY)
    ctx.rotate((Number(s.rotation) * Math.PI) / 180)
    ctx.translate(-centerX, -centerY)
  }

  if (s.effect === 'plate') drawPlate(ctx, s, l, area, y0, W)

  l.lines.forEach((line, i) => {
    const y = y0 + i * l.lineHeight
    let lineFill = fill
    if (s.fillMode === 'gradient') {
      ctx.font = fontString(s.font, l.size)
      const width = ctx.measureText(line).width
      const startX = s.align === 'left' ? anchorX : s.align === 'right' ? anchorX - width : anchorX - width / 2
      lineFill = makeGradient(ctx, startX, width, y, l.size, s)
    }
    const style = { ...s, fontSize: l.size }
    paintLine(ctx, line, anchorX, y, lineFill, style, W)
  })
  ctx.restore()
}

function drawSubtitle(ctx, s, l, area, y0, W) {
  const layer = layerOf(s, 'subtitle')
  if (!layer.visible || layer.opacity <= 0.001 || !s.subtitle) return
  const blend = BLEND_MODES.find((mode) => mode.id === layer.blend)?.value || 'source-over'
  const anchorX = s.align === 'left' ? area.x : s.align === 'right' ? area.x + area.w : area.x + area.w / 2
  const y = y0 + (l.lines.length - 1) * l.lineHeight + l.gap + l.subSize
  const centerX = area.x + area.w / 2
  const centerY = y0 + l.blockH / 2

  ctx.save()
  ctx.globalAlpha = layer.opacity * clamp(Number(s.subtitleOpacity ?? 0.78), 0, 1)
  ctx.globalCompositeOperation = blend
  ctx.textAlign = s.align
  ctx.textBaseline = 'alphabetic'
  ctx.font = `500 ${l.subSize}px "Golos Text", system-ui, sans-serif`
  if (ctx.letterSpacing !== undefined) ctx.letterSpacing = '0px'
  if (s.rotation) {
    ctx.translate(centerX, centerY)
    ctx.rotate((Number(s.rotation) * Math.PI) / 180)
    ctx.translate(-centerX, -centerY)
  }
  const shadowBlur = Number(s.shadowBlur || 0)
  if (shadowBlur > 0) {
    ctx.shadowColor = rgba(s.shadowColor || '#080705', clamp(Number(s.shadowOpacity ?? 0.6), 0, 1))
    ctx.shadowBlur = shadowBlur * 0.7 * (W / 1280)
    ctx.shadowOffsetY = Number(s.shadowOffsetY || 0) * 0.5
  }
  ctx.fillStyle = s.subtitleColor || PAPER
  ctx.fillText(s.subtitle, anchorX, y)
  ctx.restore()
}

function drawGuide(ctx, guide, W, H) {
  if (!guide || guide === 'none') return
  const m = Math.round(Math.min(W, H) * 0.05)
  ctx.save()
  ctx.lineWidth = Math.max(1, Math.round(W * 0.0016))
  ctx.strokeStyle = 'rgba(255,255,255,0.62)'
  ctx.fillStyle = 'rgba(8,7,5,0.32)'
  ctx.setLineDash([Math.round(W * 0.009), Math.round(W * 0.009)])
  ctx.font = `500 ${Math.max(14, Math.round(W * 0.013))}px "JetBrains Mono", monospace`
  ctx.textBaseline = 'top'

  if (guide === 'thirds') {
    for (let i = 1; i < 3; i += 1) {
      ctx.beginPath()
      ctx.moveTo((W / 3) * i, m)
      ctx.lineTo((W / 3) * i, H - m)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(m, (H / 3) * i)
      ctx.lineTo(W - m, (H / 3) * i)
      ctx.stroke()
    }
  } else if (guide === 'center') {
    ctx.beginPath()
    ctx.moveTo(W / 2, m)
    ctx.lineTo(W / 2, H - m)
    ctx.moveTo(m, H / 2)
    ctx.lineTo(W - m, H / 2)
    ctx.stroke()
    const boxW = W * 0.34
    const boxH = H * 0.34
    ctx.strokeRect(W / 2 - boxW / 2, H / 2 - boxH / 2, boxW, boxH)
    ctx.beginPath()
    ctx.arc(W / 2, H / 2, Math.min(W, H) * 0.035, 0, Math.PI * 2)
    ctx.stroke()
  } else if (guide === 'youtube') {
    ctx.strokeRect(m, m, W - m * 2, H - m * 2)
    const zoneW = W * 0.19
    const zoneH = H * 0.14
    ctx.fillStyle = 'rgba(188,74,44,0.24)'
    ctx.fillRect(W - m - zoneW, H - m - zoneH, zoneW, zoneH)
    ctx.strokeRect(W - m - zoneW, H - m - zoneH, zoneW, zoneH)
    ctx.fillStyle = 'rgba(255,255,255,0.8)'
    ctx.fillText('TIME', W - m - zoneW + 10, H - m - zoneH + 8)
  } else if (guide === 'shorts' || guide === 'tiktok') {
    const top = H * 0.11
    const bottom = H * 0.2
    const right = W * 0.14
    ctx.strokeRect(m, top, W - m * 2, H - top - bottom)
    ctx.fillStyle = 'rgba(8,7,5,0.38)'
    ctx.fillRect(0, 0, W, top)
    ctx.fillRect(0, H - bottom, W, bottom)
    ctx.fillRect(W - right, top, right, H - top - bottom)
    ctx.fillStyle = 'rgba(255,255,255,0.8)'
    ctx.fillText(guide === 'tiktok' ? 'TIKTOK UI' : 'SHORTS UI', W - right + 8, top + 8)
    ctx.fillText('CAPTION', m + 8, H - bottom + 8)
  }

  ctx.restore()
}

function normalizedOrder(s) {
  const order = Array.isArray(s.layerOrder) ? s.layerOrder.filter((id) => DEFAULT_LAYER_ORDER.includes(id)) : []
  for (const id of DEFAULT_LAYER_ORDER) if (!order.includes(id)) order.push(id)
  return [...new Set(order)]
}

/**
 * Рисует обложку в выбранном формате (16:9 или 9:16)
 * и возвращает метрики для оценки композиции.
 */
export function renderCover(ctx, state, img, options = {}) {
  const s = state
  const fmt = formatOf(s)
  const W = fmt.w
  const H = fmt.h
  const insets = frameInsets(s.frame, W, H)
  const imageRect = {
    x: insets.left,
    y: insets.top,
    w: W - insets.left - insets.right,
    h: H - insets.top - insets.bottom,
  }

  ctx.save()
  ctx.clearRect(0, 0, W, H)
  ctx.fillStyle = s.frame === 'polaroid' ? '#FBF7EF' : '#0E0D0B'
  ctx.fillRect(0, 0, W, H)

  const baseArea = textArea(s, insets, W, H)
  const l = layoutText(ctx, s, baseArea, W, H)
  const area = applyTextOffset(ctx, s, l, baseArea, W, H)
  const zone = textZone(s, area, l, imageRect)
  let luma = null
  const lumaNow = () => {
    if (luma === null) luma = sampleLuma(ctx, zone)
    return luma
  }

  for (const layerId of normalizedOrder(s)) {
    if (layerId === 'background') drawBackground(ctx, s, img, imageRect, W, H)
    else if (layerId === 'overlay') drawOverlay(ctx, s, W, H)
    else if (layerId === 'title') drawTitle(ctx, s, l, area, anchorY(s, area, l.blockH, l.size), lumaNow(), W)
    else if (layerId === 'subtitle') drawSubtitle(ctx, s, l, area, anchorY(s, area, l.blockH, l.size), W)
  }

  if (options.guide) drawGuide(ctx, options.guide, W, H)
  else if (options.safe) drawGuide(ctx, 'thirds', W, H)
  if (options.watermark) drawWatermark(ctx, s.frame, W, H)

  ctx.restore()

  const lumaValue = lumaNow()
  const fill = resolvedFill(s, lumaValue)
  let colorLuma = colorLumaOf(fill)
  if (s.fillMode === 'gradient') {
    colorLuma = (colorLumaOf(s.gradientFrom || '#FFD400') + colorLumaOf(s.gradientTo || '#FF5C00')) / 2
  }
  let contrast = Math.abs(colorLuma - lumaValue)
  if (s.frame !== 'none') contrast = Math.max(contrast, 210)
  if (s.effect === 'plate') contrast = Math.max(contrast, 190)
  if (s.effect === 'outline') contrast = Math.max(contrast, 150)
  if (s.effect === 'neon') contrast = Math.max(contrast, 165)

  return {
    luma: lumaValue,
    lines: l.lines.length,
    size: l.size,
    sizeRatio: l.size / W,
    width: W,
    height: H,
    color: fill,
    contrast,
    covered: l.blockH / H,
  }
}

export function renderToCanvas(canvas, state, img, options = {}) {
  const fmt = formatOf(state)
  const ctx = canvas.getContext('2d')
  canvas.width = fmt.w
  canvas.height = fmt.h
  return renderCover(ctx, state, img, options)
}
