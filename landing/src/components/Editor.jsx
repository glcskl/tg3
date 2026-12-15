import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ALIGNS,
  BASE_STATE,
  BLEND_MODES,
  DEFAULT_LAYER_ORDER,
  EFFECTS,
  FONTS,
  FORMATS,
  FRAMES,
  GUIDES,
  LAYERS,
  LOOKS,
  PHOTOS,
  POSITIONS,
  PRESETS,
  fontById,
  formatOf,
  layerOf,
  lookById,
  lookStyle,
  photoById,
} from '../lib/presets.js'
import { loadImage, renderCover, renderToCanvas, warmFonts } from '../lib/render.js'
import { scoreCover } from '../lib/score.js'
import { FREE_LIMIT, registerExport, remaining } from '../lib/account.js'
import AiAssistant from './AiAssistant.jsx'
import FontLibrary from './FontLibrary.jsx'

const imageCache = new Map()

const TABS = [
  { id: 'ai', name: 'ИИ-сборка', note: 'текст → настройки' },
  { id: 'photo', name: 'Фото', note: 'свет и цвет' },
  { id: 'text', name: 'Текст', note: 'типографика' },
  { id: 'fonts', name: 'Шрифты', note: `${FONTS.length} гарнитур` },
  { id: 'layers', name: 'Слои', note: 'порядок и режимы' },
  { id: 'guides', name: 'Сетки', note: 'safe zone' },
]

const EFFECT_STYLE = {
  shadow: { shadowBlur: 22, shadowOpacity: 0.6, strokeWidth: 0, glowBlur: 0 },
  outline: { strokeWidth: 8, shadowBlur: 0, glowBlur: 0 },
  plate: { strokeWidth: 0, shadowBlur: 0, glowBlur: 0 },
  neon: { glowBlur: 34, glowOpacity: 0.9, strokeWidth: 0, shadowBlur: 0 },
  auto: { shadowBlur: 14, strokeWidth: 0, glowBlur: 0 },
  flat: { strokeWidth: 0, shadowBlur: 0, glowBlur: 0 },
}

const EMPTY_TYPOGRAPHY = {
  titleSize: 1,
  lineHeight: 1.08,
  letterSpacing: 0,
  rotation: 0,
  titleColor: '#F7F2E7',
  subtitleColor: '#F7F2E7',
  subtitleOpacity: 0.78,
  strokeWidth: 0,
  shadowBlur: 20,
  shadowOffsetX: 0,
  shadowOffsetY: 6,
  shadowOpacity: 0.6,
  glowBlur: 0,
  fillMode: 'solid',
  gradientAngle: 90,
}

function getPhoto(id) {
  if (!imageCache.has(id)) {
    imageCache.set(id, loadImage(`${import.meta.env.BASE_URL}${photoById(id).src}`))
  }
  return imageCache.get(id)
}

function toBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('empty blob'))), type, quality)
  })
}

const clampOffset = (value) => Math.min(1, Math.max(-1, value))

function ChipRow({ label, options, value, onChange, disabled = false }) {
  return (
    <div className={`chips${disabled ? ' is-disabled' : ''}`}>
      <span className="chips__label">{label}</span>
      <div className="chips__row" role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            className={`chip ${value === option.id ? 'is-active' : ''}`}
            aria-pressed={value === option.id}
            disabled={disabled}
            onClick={() => onChange(option.id)}
          >
            {option.name}
          </button>
        ))}
      </div>
    </div>
  )
}

function Slider({ label, value, min, max, step, onChange, display, disabled = false }) {
  return (
    <label className={`slider${disabled ? ' is-disabled' : ''}`}>
      <span className="slider__label">
        {label}
        <span className="mono">{display ?? value}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}

function ColorField({ label, value, onChange, disabled = false }) {
  return (
    <label className={`color-field${disabled ? ' is-disabled' : ''}`}>
      <span>{label}</span>
      <span className="color-field__ctl">
        <input
          type="color"
          value={value || '#000000'}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
        />
        <code>{value || '#000000'}</code>
      </span>
    </label>
  )
}

function SelectField({ label, value, options, onChange, disabled = false }) {
  return (
    <label className="field field--compact">
      <span>{label}</span>
      <select value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
    </label>
  )
}

export default function Editor({ state, setState, account, setAccount, onOpenPaywall }) {
  const canvasRef = useRef(null)
  const objectUrlRef = useRef(null)
  const dragRef = useRef(null)
  const [img, setImg] = useState(null)
  const [meta, setMeta] = useState(null)
  const [uploaded, setUploaded] = useState(null)
  const [toast, setToast] = useState(null)
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState('ai')
  const [aiFlash, setAiFlash] = useState(0)
  const [dragging, setDragging] = useState(false)

  const fmt = formatOf(state)
  const score = scoreCover(meta, state)
  const left = remaining(account)
  const guide = GUIDES.find((item) => item.id === state.guide) || GUIDES[0]
  const look = lookById(state.look)
  const layers = state.layers || {}
  const titleLayer = layerOf(state, 'title')
  const subtitleLayer = layerOf(state, 'subtitle')
  const overlayLayer = layerOf(state, 'overlay')
  const backgroundLayer = layerOf(state, 'background')
  const titleLocked = titleLayer.locked
  const subtitleLocked = subtitleLayer.locked
  const textLocked = titleLocked || subtitleLocked
  const activeFont = fontById(state.font)
  const update = useCallback((patch) => setState((current) => ({ ...current, ...patch })), [setState])

  const showToast = useCallback((text) => {
    setToast(text)
    window.clearTimeout(showToast.timer)
    showToast.timer = window.setTimeout(() => setToast(null), 3600)
  }, [])

  const updateLayer = useCallback(
    (id, patch) => {
      setState((current) => ({
        ...current,
        layers: {
          ...(current.layers || {}),
          [id]: { ...layerOf(current, id), ...patch },
        },
      }))
    },
    [setState],
  )

  const moveLayer = useCallback(
    (id, direction) => {
      setState((current) => {
        const order = [...(current.layerOrder || DEFAULT_LAYER_ORDER)]
        const index = order.indexOf(id)
        const next = index + direction
        if (index < 0 || next < 0 || next >= order.length) return current
        ;[order[index], order[next]] = [order[next], order[index]]
        return { ...current, layerOrder: order }
      })
    },
    [setState],
  )

  const applyAiPlan = useCallback(
    (patch) => {
      setState((current) => {
        const next = { ...current, ...patch }
        if (patch.position !== undefined && patch.textOffsetY === undefined) next.textOffsetY = 0
        if (patch.align !== undefined && patch.textOffsetX === undefined) next.textOffsetX = 0
        if (patch.layers) {
          next.layers = { ...(current.layers || {}) }
          for (const [id, layer] of Object.entries(patch.layers)) {
            next.layers[id] = { ...layerOf(current, id), ...layer }
          }
        }
        if (patch.layerOrder) next.layerOrder = [...patch.layerOrder]
        return next
      })
      setAiFlash((v) => v + 1)
      showToast('ИИ-план применён: проверьте текст, слои и сетку')
    },
    [setState, showToast],
  )

  useEffect(() => {
    let alive = true
    warmFonts()
    getPhoto(state.photo)
      .then((image) => {
        if (alive) setImg(image)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [state.photo])

  useEffect(() => {
    if (!img) return undefined
    let alive = true
    const draw = async () => {
      await warmFonts()
      if (!alive || !canvasRef.current) return
      const result = renderToCanvas(canvasRef.current, state, img, {
        guide: state.guide,
        watermark: !account.pro,
      })
      setMeta(result)
    }
    draw()
    return () => {
      alive = false
    }
  }, [state, img, account.pro])

  useEffect(
    () => () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
    },
    [],
  )

  function handleFile(file) {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast('Подойдёт JPEG, PNG или WebP')
      return
    }
    if (file.size > 20 * 1024 * 1024) {
      showToast('Файл больше 20 МБ — сожмите его заранее')
      return
    }
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
    const url = URL.createObjectURL(file)
    objectUrlRef.current = url
    loadImage(url)
      .then((image) => {
        setImg(image)
        setUploaded(file.name.length > 22 ? `${file.name.slice(0, 20)}…` : file.name)
        showToast('Фото загружено — обрабатывается локально')
      })
      .catch(() => showToast('Не удалось открыть файл'))
  }

  function pickDemo(photo) {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = null
    }
    setUploaded(null)
    update({ photo })
  }

  function onCanvasPointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if (textLocked) {
      showToast('Снимите блокировку текста, чтобы двигать его по кадру')
      return
    }
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    event.preventDefault()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    dragRef.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      offsetX: Number(state.textOffsetX || 0),
      offsetY: Number(state.textOffsetY || 0),
      width: rect.width,
      height: rect.height,
    }
    setDragging(true)
  }

  function onCanvasPointerMove(event) {
    const drag = dragRef.current
    if (!drag || drag.id !== event.pointerId) return
    event.preventDefault()
    const dx = (event.clientX - drag.x) / drag.width
    const dy = (event.clientY - drag.y) / drag.height
    update({
      textOffsetX: Number(clampOffset(drag.offsetX + dx / 0.45).toFixed(3)),
      textOffsetY: Number(clampOffset(drag.offsetY + dy / 0.45).toFixed(3)),
    })
  }

  function endCanvasDrag(event) {
    const drag = dragRef.current
    if (!drag || drag.id !== event.pointerId) return
    try {
      event.currentTarget.releasePointerCapture?.(event.pointerId)
    } catch {
      /* указатель уже отпущен */
    }
    dragRef.current = null
    setDragging(false)
  }

  function applyPreset(id) {
    const preset = PRESETS.find((item) => item.id === id)
    if (!preset) return
    update({ preset: id, textOffsetX: 0, textOffsetY: 0, ...preset.style })
  }

  function applyLook(id) {
    update({ look: id, ...lookStyle(id) })
  }

  function applyEffect(id) {
    update({ effect: id, ...(EFFECT_STYLE[id] || {}) })
  }

  function chooseFrame(id) {
    update({
      frame: id,
      ...(id === 'none'
        ? {}
        : {
            titleColor: '#17140F',
            subtitleColor: '#17140F',
          }),
    })
  }

  function randomStyle() {
    const pick = (list) => list[Math.floor(Math.random() * list.length)].id
    const pickedLook = lookById(pick(LOOKS))
    update({
      preset: 'custom',
      look: pickedLook.id,
      ...pickedLook.style,
      font: pick(FONTS),
      effect: pick(EFFECTS),
      position: pick(POSITIONS),
      align: pick(ALIGNS),
      textOffsetX: 0,
      textOffsetY: 0,
      frame: Math.random() > 0.78 ? 'polaroid' : Math.random() > 0.86 ? 'bars' : 'none',
      temp: Number((Math.random() * 1.1 - 0.55).toFixed(2)),
      contrast: Number((1 + Math.random() * 0.24).toFixed(2)),
      saturation: Number((0.9 + Math.random() * 0.5).toFixed(2)),
      darken: Number((0.24 + Math.random() * 0.4).toFixed(2)),
      vignette: Number((Math.random() * 0.5).toFixed(2)),
      grain: Number((Math.random() * 0.16).toFixed(2)),
      rotation: Number((Math.random() * 8 - 4).toFixed(1)),
      letterSpacing: Number((Math.random() * 6 - 1).toFixed(1)),
      titleSize: Number((0.94 + Math.random() * 0.28).toFixed(2)),
    })
  }

  function centerText(axis) {
    if (axis === 'x') update({ align: 'center', textOffsetX: 0 })
    else if (axis === 'y') update({ position: 'center', textOffsetY: 0 })
    else update({ align: 'center', position: 'center', textOffsetX: 0, textOffsetY: 0 })
  }

  async function exportCover(type) {
    if (!account.pro && left <= 0) {
      onOpenPaywall('quota')
      return
    }
    setBusy(true)
    try {
      const off = document.createElement('canvas')
      off.width = fmt.w
      off.height = fmt.h
      renderCover(off.getContext('2d'), state, img, { watermark: !account.pro })

      let blob
      if (type === 'png') {
        blob = await toBlob(off, 'image/png')
        let scale = 0.9
        while (blob.size > 2 * 1024 * 1024 && scale > 0.58) {
          const scaled = document.createElement('canvas')
          scaled.width = Math.round(fmt.w * scale)
          scaled.height = Math.round(fmt.h * scale)
          scaled.getContext('2d').drawImage(off, 0, 0, scaled.width, scaled.height)
          blob = await toBlob(scaled, 'image/png')
          scale -= 0.08
        }
      } else {
        let quality = 0.94
        blob = await toBlob(off, 'image/jpeg', quality)
        while (blob.size > 2 * 1024 * 1024 && quality > 0.6) {
          quality -= 0.06
          blob = await toBlob(off, 'image/jpeg', quality)
        }
      }

      const name = `covercraft-${fmt.id}-${new Date().toISOString().slice(0, 10)}-${Date.now()
        .toString()
        .slice(-4)}.${type}`
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = name
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(link.href), 5000)

      const next = account.pro ? account : registerExport(account)
      if (!account.pro) setAccount(next)
      const rest = remaining(next)
      showToast(
        `Скачано · ${fmt.w} × ${fmt.h} · ${(blob.size / 1024 / 1024).toFixed(2)} МБ${
          Number.isFinite(rest) ? ` · осталось ${rest} из ${FREE_LIMIT}` : ' · без водяного знака'
        }`,
      )
    } catch {
      showToast('Экспорт не удался — попробуйте ещё раз')
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setState({
      ...BASE_STATE,
      layerOrder: [...BASE_STATE.layerOrder],
      layers: Object.fromEntries(
        Object.entries(BASE_STATE.layers).map(([id, layer]) => [id, { ...layer }]),
      ),
    })
    setUploaded(null)
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = null
    }
  }

  return (
    <section className="section editor" id="editor">
      <div className="container">
        <div className="section-head">
          <p className="eyebrow">
            <span className="eyebrow__rule" aria-hidden />
            02 / редактор
          </p>
          <h2 className="display section-head__title">
            Соберите обложку <em>прямо здесь</em>
          </h2>
          <p className="section-head__lede">
            Canvas, локальные фильтры, слои, safe zone и проверка читаемости. ИИ-план приходит как
            JSON и применяет настройки, а не генерирует картинку заново. Ни одна фотография не уходит
            на сервер.
          </p>
        </div>

        <div className="studio">
          <div className="studio__stage">
            <div className="stage__head">
              <span className="mono">
                Холст · {fmt.w} × {fmt.h} · {fmt.ratio}
              </span>
              <div className="stage__tools">
                <button type="button" className="stage__tool mono" onClick={() => setTab('guides')}>
                  {guide.name}
                </button>
                <button
                  type="button"
                  className={`stage__ai ${tab === 'ai' ? 'is-on' : ''}`}
                  onClick={() => setTab('ai')}
                  data-demo="ai-tool"
                >
                  <span className="stage__ai-star" aria-hidden>✦</span>
                  ИИ-сборка
                </button>
              </div>
            </div>

            <div
              className={`stage__canvas${fmt.h > fmt.w ? ' stage__canvas--vertical' : ''}${
                dragging ? ' is-dragging' : ''
              }`}
              onPointerDown={onCanvasPointerDown}
              onPointerMove={onCanvasPointerMove}
              onPointerUp={endCanvasDrag}
              onPointerCancel={endCanvasDrag}
              onLostPointerCapture={endCanvasDrag}
            >
              <canvas ref={canvasRef} width={fmt.w} height={fmt.h} />
              {aiFlash > 0 && <span key={aiFlash} className="stage__ai-sweep" aria-hidden />}
              {!textLocked && (
                <span className="stage__drag-hint mono" aria-hidden>
                  перетащите текст
                </span>
              )}
              {!account.pro && <span className="stage__watermark mono">free · водяной знак</span>}
            </div>

            <div className="stage__foot">
              <div className="score">
                <div className="score__num">
                  <span>{score.score}</span>
                  <small>/100</small>
                </div>
                <div className="score__body">
                  <div className="score__top">
                    <strong>{score.label}</strong>
                    <span className="mono">оценка композиции</span>
                  </div>
                  <p>{score.verdict}</p>
                  <div className="score__bar" aria-hidden>
                    <span style={{ width: `${score.score}%` }} />
                  </div>
                </div>
              </div>

              <ul className="checks">
                {score.items.map((item) => (
                  <li key={item.id} className={item.ok ? 'is-ok' : 'is-off'} title={item.hint}>
                    <span className="checks__tick" aria-hidden>
                      {item.ok ? '✓' : '·'}
                    </span>
                    {item.text}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <aside className="panel panel--tabs" aria-label="Настройки обложки">
            <div className="panel__head">
              <span className="mono">Панель настроек</span>
              <span className={`panel__quota ${!account.pro && left === 0 ? 'is-empty' : ''}`}>
                {account.pro ? 'PRO · без лимита' : `${left} из ${FREE_LIMIT} генераций`}
              </span>
            </div>

            <div className="panel__tabs" role="tablist" aria-label="Разделы редактора">
              {TABS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.id}
                  className={`panel-tab ${tab === item.id ? 'is-active' : ''}`}
                  onClick={() => setTab(item.id)}
                >
                  <span>{item.name}</span>
                  <small>{item.note}</small>
                </button>
              ))}
            </div>

            <div className="panel__body">
              {tab === 'ai' && (
                <AiAssistant state={state} onApply={applyAiPlan} onOpenTab={setTab} />
              )}

              {tab === 'photo' && (
                <>
                  <div className="group">
                    <div className="group__head">
                      <span>Формат</span>
                      <span className="mono">
                        {fmt.w} × {fmt.h}
                      </span>
                    </div>
                    <div className="chips__row" role="group" aria-label="Формат обложки">
                      {FORMATS.map((option) => (
                        <button
                          key={option.id}
                          type="button"
                          className={`chip ${state.format === option.id ? 'is-active' : ''}`}
                          aria-pressed={state.format === option.id}
                          onClick={() => update({ format: option.id })}
                        >
                          {option.name} · {option.ratio}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="group">
                    <div className="group__head">
                      <span>Фото</span>
                      <span className="mono">{uploaded ? 'своё' : 'демо'}</span>
                    </div>
                    <div className="photos">
                      {PHOTOS.map((photo) => (
                        <button
                          key={photo.id}
                          type="button"
                          className={`photo ${!uploaded && state.photo === photo.id ? 'is-active' : ''}`}
                          onClick={() => pickDemo(photo.id)}
                          title={photo.name}
                        >
                          <img src={`${import.meta.env.BASE_URL}${photo.src}`} alt="" loading="lazy" />
                          <span>{photo.name}</span>
                        </button>
                      ))}
                    </div>
                    <label
                      className="upload"
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => {
                        event.preventDefault()
                        handleFile(event.dataTransfer.files?.[0])
                      }}
                    >
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(event) => handleFile(event.target.files?.[0])}
                      />
                      <span className="upload__title">Перетащите фото или выберите файл</span>
                      <span className="mono">JPEG · PNG · WebP · до 20 МБ</span>
                    </label>
                  </div>

                  <div className="group">
                    <div className="group__head">
                      <span>Фильтр и свет</span>
                      <button
                        type="button"
                        className="link-btn"
                        onClick={() =>
                          update({
                            look: 'none',
                            ...lookStyle('none'),
                          })
                        }
                      >
                        Сбросить цвет
                      </button>
                    </div>
                    <ChipRow
                      label="Пресет обработки"
                      options={LOOKS.map((item) => ({ id: item.id, name: item.name }))}
                      value={state.look}
                      onChange={applyLook}
                    />
                    <p className="group__note">{look.note}</p>

                    <p className="subhead mono">Свет и цвет</p>
                    <Slider
                      label="Температура"
                      value={state.temp}
                      min={-0.6}
                      max={0.6}
                      step={0.02}
                      onChange={(v) => update({ temp: v })}
                      display={state.temp > 0 ? `+${state.temp.toFixed(2)}` : state.temp.toFixed(2)}
                    />
                    <Slider
                      label="Яркость"
                      value={state.brightness}
                      min={0.7}
                      max={1.3}
                      step={0.01}
                      onChange={(v) => update({ brightness: v })}
                      display={state.brightness.toFixed(2)}
                    />
                    <Slider
                      label="Контраст"
                      value={state.contrast}
                      min={0.7}
                      max={1.4}
                      step={0.01}
                      onChange={(v) => update({ contrast: v })}
                      display={state.contrast.toFixed(2)}
                    />
                    <Slider
                      label="Насыщенность"
                      value={state.saturation}
                      min={0}
                      max={1.6}
                      step={0.01}
                      onChange={(v) => update({ saturation: v })}
                      display={state.saturation.toFixed(2)}
                    />
                    <Slider
                      label="Цветовой тон"
                      value={state.hue}
                      min={-180}
                      max={180}
                      step={1}
                      onChange={(v) => update({ hue: v })}
                      display={`${Math.round(state.hue)}°`}
                    />
                    <Slider
                      label="Виньетка"
                      value={state.vignette}
                      min={0}
                      max={0.9}
                      step={0.01}
                      onChange={(v) => update({ vignette: v })}
                      display={`${Math.round(state.vignette * 100)}%`}
                    />
                    <Slider
                      label="Зерно"
                      value={state.grain}
                      min={0}
                      max={0.4}
                      step={0.01}
                      onChange={(v) => update({ grain: v })}
                      display={`${Math.round(state.grain * 100)}%`}
                    />

                    <p className="subhead mono">Кадр и оптика</p>
                    <Slider
                      label="Затемнение под текст"
                      value={state.darken}
                      min={0}
                      max={0.8}
                      step={0.01}
                      onChange={(v) => update({ darken: v })}
                      display={`${Math.round(state.darken * 100)}%`}
                    />
                    <Slider
                      label="Размытие фона"
                      value={state.blur}
                      min={0}
                      max={12}
                      step={0.1}
                      onChange={(v) => update({ blur: v })}
                      display={`${state.blur.toFixed(1)} px`}
                    />
                    <Slider
                      label="Кадрирование"
                      value={state.zoom}
                      min={1}
                      max={1.5}
                      step={0.01}
                      onChange={(v) => update({ zoom: v })}
                      display={`×${state.zoom.toFixed(2)}`}
                    />
                  </div>
                </>
              )}

              {tab === 'text' && (
                <>
                  <div className="group">
                    <div className="group__head">
                      <span>Содержание</span>
                      <span className="mono">
                        {(state.title || '').length}/64
                        {titleLocked ? ' · слой заблокирован' : ''}
                      </span>
                    </div>
                    <label className={`field${titleLocked ? ' is-disabled' : ''}`}>
                      <span>Заголовок</span>
                      <input
                        type="text"
                        value={state.title}
                        maxLength={64}
                        disabled={titleLocked}
                        placeholder="О чём видео"
                        onChange={(event) => update({ title: event.target.value })}
                      />
                    </label>
                    <label className={`field${subtitleLocked ? ' is-disabled' : ''}`}>
                      <span>Подзаголовок</span>
                      <input
                        type="text"
                        value={state.subtitle}
                        maxLength={48}
                        disabled={subtitleLocked}
                        placeholder="Контекст или деталь"
                        onChange={(event) => update({ subtitle: event.target.value })}
                      />
                    </label>
                  </div>

                  <div className="group">
                    <div className="group__head">
                      <span>Шрифт и композиция</span>
                      <button
                        type="button"
                        className="link-btn"
                        onClick={() =>
                          update({
                            ...EMPTY_TYPOGRAPHY,
                            titleColor: '#F7F2E7',
                            subtitleColor: '#F7F2E7',
                            shadowColor: '#080705',
                            strokeColor: '#0C0A08',
                            gradientFrom: '#FFD400',
                            gradientTo: '#FF5C00',
                          })
                        }
                      >
                        Сбросить типографику
                      </button>
                    </div>
                    <SelectField
                      label="Шрифт"
                      value={state.font}
                      options={FONTS}
                      disabled={textLocked}
                      onChange={(v) => update({ font: v })}
                    />
                    <div className="font-current mono">
                      {activeFont.group} · {activeFont.note}
                      <button type="button" className="link-btn" onClick={() => setTab('fonts')}>
                        библиотека шрифтов →
                      </button>
                    </div>
                    <ChipRow
                      label="Эффект текста"
                      options={EFFECTS}
                      value={state.effect}
                      onChange={applyEffect}
                    />
                    <ChipRow
                      label="Позиция"
                      options={POSITIONS}
                      value={state.position}
                      onChange={(v) => update({ position: v, textOffsetY: 0 })}
                    />
                    <ChipRow
                      label="Выравнивание"
                      options={ALIGNS}
                      value={state.align}
                      onChange={(v) => update({ align: v, textOffsetX: 0 })}
                    />
                    <p className="group__note">
                      Перетащите текст прямо на холсте или задайте сдвиг ползунками. Кнопки позиции и
                      выравнивания возвращают текст к привязке.
                    </p>
                    <div className="slider-pair">
                      <Slider
                        label="Сдвиг по X"
                        value={Math.round((state.textOffsetX || 0) * 100)}
                        min={-100}
                        max={100}
                        step={1}
                        disabled={textLocked}
                        onChange={(v) => update({ textOffsetX: v / 100 })}
                        display={`${Math.round((state.textOffsetX || 0) * 100)}%`}
                      />
                      <Slider
                        label="Сдвиг по Y"
                        value={Math.round((state.textOffsetY || 0) * 100)}
                        min={-100}
                        max={100}
                        step={1}
                        disabled={textLocked}
                        onChange={(v) => update({ textOffsetY: v / 100 })}
                        display={`${Math.round((state.textOffsetY || 0) * 100)}%`}
                      />
                    </div>
                    <button
                      type="button"
                      className="link-btn"
                      disabled={textLocked}
                      onClick={() => update({ textOffsetX: 0, textOffsetY: 0 })}
                    >
                      Сбросить свободную позицию
                    </button>
                    <ChipRow
                      label="Рамка"
                      options={FRAMES}
                      value={state.frame}
                      onChange={chooseFrame}
                    />
                    <Slider
                      label="Размер заголовка"
                      value={state.titleSize}
                      min={0.6}
                      max={1.6}
                      step={0.01}
                      onChange={(v) => update({ titleSize: v })}
                      display={`×${state.titleSize.toFixed(2)}`}
                    />
                    <Slider
                      label="Межстрочный интервал"
                      value={state.lineHeight}
                      min={0.9}
                      max={1.4}
                      step={0.01}
                      onChange={(v) => update({ lineHeight: v })}
                      display={state.lineHeight.toFixed(2)}
                    />
                    <Slider
                      label="Межбуквенный интервал"
                      value={state.letterSpacing}
                      min={-3}
                      max={14}
                      step={0.5}
                      onChange={(v) => update({ letterSpacing: v })}
                      display={`${state.letterSpacing.toFixed(1)} px`}
                    />
                    <Slider
                      label="Поворот текста"
                      value={state.rotation}
                      min={-15}
                      max={15}
                      step={1}
                      onChange={(v) => update({ rotation: v })}
                      display={`${Math.round(state.rotation)}°`}
                    />
                  </div>

                  <div className="group">
                    <div className="group__head">
                      <span>Заливка</span>
                      <span className="mono">{state.fillMode === 'gradient' ? 'градиент' : 'цвет'}</span>
                    </div>
                    <ChipRow
                      label="Режим"
                      options={[
                        { id: 'solid', name: 'Цвет' },
                        { id: 'gradient', name: 'Градиент' },
                      ]}
                      value={state.fillMode}
                      onChange={(v) => update({ fillMode: v })}
                    />
                    {state.fillMode === 'gradient' ? (
                      <>
                        <ColorField
                          label="Градиент от"
                          value={state.gradientFrom}
                          onChange={(v) => update({ gradientFrom: v })}
                        />
                        <ColorField
                          label="Градиент до"
                          value={state.gradientTo}
                          onChange={(v) => update({ gradientTo: v })}
                        />
                        <Slider
                          label="Угол градиента"
                          value={state.gradientAngle}
                          min={0}
                          max={360}
                          step={1}
                          onChange={(v) => update({ gradientAngle: v })}
                          display={`${Math.round(state.gradientAngle)}°`}
                        />
                      </>
                    ) : (
                      <ColorField
                        label="Цвет заголовка"
                        value={state.titleColor}
                        onChange={(v) => update({ titleColor: v })}
                      />
                    )}
                    <ColorField
                      label="Цвет подзаголовка"
                      value={state.subtitleColor}
                      onChange={(v) => update({ subtitleColor: v })}
                    />
                    <Slider
                      label="Прозрачность подзаголовка"
                      value={state.subtitleOpacity}
                      min={0}
                      max={1}
                      step={0.01}
                      onChange={(v) => update({ subtitleOpacity: v })}
                      display={`${Math.round(state.subtitleOpacity * 100)}%`}
                    />
                  </div>

                  <div className="group">
                    <div className="group__head">
                      <span>Обводка, тень, свечение</span>
                      <span className="mono">независимые слои эффектов</span>
                    </div>
                    <ColorField
                      label="Цвет обводки"
                      value={state.strokeColor}
                      onChange={(v) => update({ strokeColor: v })}
                    />
                    <Slider
                      label="Толщина обводки"
                      value={state.strokeWidth}
                      min={0}
                      max={16}
                      step={0.5}
                      onChange={(v) => update({ strokeWidth: v })}
                      display={`${state.strokeWidth.toFixed(1)} px`}
                    />
                    <p className="subhead mono">Тень</p>
                    <ColorField
                      label="Цвет тени"
                      value={state.shadowColor}
                      onChange={(v) => update({ shadowColor: v })}
                    />
                    <Slider
                      label="Размытие тени"
                      value={state.shadowBlur}
                      min={0}
                      max={60}
                      step={1}
                      onChange={(v) => update({ shadowBlur: v })}
                      display={`${Math.round(state.shadowBlur)} px`}
                    />
                    <Slider
                      label="Плотность тени"
                      value={state.shadowOpacity}
                      min={0}
                      max={1}
                      step={0.01}
                      onChange={(v) => update({ shadowOpacity: v })}
                      display={`${Math.round(state.shadowOpacity * 100)}%`}
                    />
                    <div className="slider-pair">
                      <Slider
                        label="Сдвиг X"
                        value={state.shadowOffsetX}
                        min={-20}
                        max={20}
                        step={1}
                        onChange={(v) => update({ shadowOffsetX: v })}
                        display={`${Math.round(state.shadowOffsetX)} px`}
                      />
                      <Slider
                        label="Сдвиг Y"
                        value={state.shadowOffsetY}
                        min={-20}
                        max={20}
                        step={1}
                        onChange={(v) => update({ shadowOffsetY: v })}
                        display={`${Math.round(state.shadowOffsetY)} px`}
                      />
                    </div>
                    <p className="subhead mono">Свечение</p>
                    <ColorField
                      label="Цвет свечения"
                      value={state.glowColor}
                      onChange={(v) => update({ glowColor: v })}
                    />
                    <Slider
                      label="Радиус свечения"
                      value={state.glowBlur}
                      min={0}
                      max={80}
                      step={1}
                      onChange={(v) => update({ glowBlur: v })}
                      display={`${Math.round(state.glowBlur)} px`}
                    />
                    <Slider
                      label="Плотность свечения"
                      value={state.glowOpacity}
                      min={0}
                      max={1}
                      step={0.01}
                      onChange={(v) => update({ glowOpacity: v })}
                      display={`${Math.round(state.glowOpacity * 100)}%`}
                    />
                  </div>
                </>
              )}

              {tab === 'fonts' && (
                <FontLibrary
                  value={state.font}
                  disabled={textLocked}
                  onSelect={(id) => update({ font: id })}
                />
              )}

              {tab === 'layers' && (
                <>
                  <div className="group">
                    <div className="group__head">
                      <span>Порядок слоёв</span>
                      <button
                        type="button"
                        className="link-btn"
                        onClick={() => update({ layerOrder: [...DEFAULT_LAYER_ORDER] })}
                      >
                        Сбросить порядок
                      </button>
                    </div>
                    <div className="layer-list">
                      {[...(state.layerOrder || DEFAULT_LAYER_ORDER)].reverse().map((id) => {
                        const meta = LAYERS.find((item) => item.id === id)
                        const layer = layerOf(state, id)
                        const order = state.layerOrder || DEFAULT_LAYER_ORDER
                        const index = order.indexOf(id)
                        return (
                          <article key={id} className={`layer-row ${layer.visible ? '' : 'is-off'}`}>
                            <div className="layer-row__top">
                              <button
                                type="button"
                                className={`icon-btn ${layer.visible ? 'is-active' : ''}`}
                                title={layer.visible ? 'Скрыть слой' : 'Показать слой'}
                                aria-pressed={layer.visible}
                                onClick={() => updateLayer(id, { visible: !layer.visible })}
                              >
                                {layer.visible ? '◉' : '○'}
                              </button>
                              <div className="layer-row__name">
                                <strong>{meta?.name || id}</strong>
                                <span className="mono">{meta?.note}</span>
                              </div>
                              <div className="layer-row__tools">
                                <button
                                  type="button"
                                  className={`icon-btn ${layer.locked ? 'is-locked' : ''}`}
                                  title={layer.locked ? 'Разблокировать' : 'Заблокировать'}
                                  aria-pressed={layer.locked}
                                  onClick={() => updateLayer(id, { locked: !layer.locked })}
                                >
                                  {layer.locked ? 'L' : '·'}
                                </button>
                                <button
                                  type="button"
                                  className="icon-btn"
                                  title="Поднять слой"
                                  disabled={index >= order.length - 1}
                                  onClick={() => moveLayer(id, 1)}
                                >
                                  ↑
                                </button>
                                <button
                                  type="button"
                                  className="icon-btn"
                                  title="Опустить слой"
                                  disabled={index <= 0}
                                  onClick={() => moveLayer(id, -1)}
                                >
                                  ↓
                                </button>
                              </div>
                            </div>
                            <div className="layer-row__settings">
                              <Slider
                                label="Прозрачность"
                                value={layer.opacity}
                                min={0}
                                max={1}
                                step={0.01}
                                onChange={(v) => updateLayer(id, { opacity: v })}
                                display={`${Math.round(layer.opacity * 100)}%`}
                              />
                              <SelectField
                                label="Режим наложения"
                                value={layer.blend}
                                options={BLEND_MODES}
                                onChange={(v) => updateLayer(id, { blend: v })}
                              />
                            </div>
                          </article>
                        )
                      })}
                    </div>
                  </div>

                  <div className="group">
                    <div className="group__head">
                      <span>Цветовой слой</span>
                      <span className="mono">{overlayLayer.visible ? 'виден' : 'скрыт'}</span>
                    </div>
                    <ColorField
                      label="Цвет тонирования"
                      value={state.overlayColor}
                      onChange={(v) => update({ overlayColor: v })}
                      disabled={!overlayLayer.visible}
                    />
                    <Slider
                      label="Плотность тонирования"
                      value={state.overlayOpacity}
                      min={0}
                      max={0.8}
                      step={0.01}
                      onChange={(v) => update({ overlayOpacity: v })}
                      display={`${Math.round(state.overlayOpacity * 100)}%`}
                      disabled={!overlayLayer.visible}
                    />
                    <SelectField
                      label="Наложение цветового слоя"
                      value={overlayLayer.blend}
                      options={BLEND_MODES}
                      onChange={(v) => updateLayer('overlay', { blend: v })}
                      disabled={!overlayLayer.visible}
                    />
                    <p className="group__note">
                      Слой можно поднять выше текста или опустить под него кнопками ↑ ↓.
                    </p>
                  </div>

                  <div className="group">
                    <div className="group__head">
                      <span>Фон</span>
                      <span className="mono">{backgroundLayer.visible ? 'виден' : 'скрыт'}</span>
                    </div>
                    <p className="group__note">
                      Скрытие фона оставляет базовую подложку. Прозрачность и режим наложения
                      применяются к фото, рамке и цветокоррекции.
                    </p>
                  </div>
                </>
              )}

              {tab === 'guides' && (
                <>
                  <div className="group">
                    <div className="group__head">
                      <span>Сетка и safe zone</span>
                      <span className="mono">{guide.name}</span>
                    </div>
                    <ChipRow
                      label="Направляющие"
                      options={GUIDES.map((item) => ({ id: item.id, name: item.name }))}
                      value={state.guide}
                      onChange={(v) => update({ guide: v })}
                    />
                    <p className="group__note">{guide.note}</p>
                  </div>

                  <div className="group">
                    <div className="group__head">
                      <span>Центрирование</span>
                      <span className="mono">быстрое выравнивание</span>
                    </div>
                    <div className="actions actions--tight">
                      <button type="button" className="btn btn--ghost" onClick={() => centerText('x')}>
                        По X
                      </button>
                      <button type="button" className="btn btn--ghost" onClick={() => centerText('y')}>
                        По Y
                      </button>
                      <button type="button" className="btn btn--solid" onClick={() => centerText('both')}>
                        В центр
                      </button>
                    </div>
                  </div>

                  <div className="group">
                    <div className="group__head">
                      <span>Платформы</span>
                      <span className="mono">подсказки</span>
                    </div>
                    <ul className="guide-list">
                      <li>
                        <strong>YouTube 16:9</strong>
                        <span>5% безопасного поля; правый нижний угол оставьте под таймкод.</span>
                      </li>
                      <li>
                        <strong>Shorts 9:16</strong>
                        <span>Верх ~11% и низ ~20% перекрывает интерфейс; справа колонка кнопок.</span>
                      </li>
                      <li>
                        <strong>TikTok 9:16</strong>
                        <span>Оставьте нижние 20% под подпись, а правые 14% — под кнопки.</span>
                      </li>
                    </ul>
                  </div>
                </>
              )}
            </div>

            <div className="group group--actions">
              <div className="actions">
                <button
                  type="button"
                  className="btn btn--solid btn--wide"
                  onClick={() => exportCover('jpeg')}
                  disabled={busy}
                >
                  {busy ? 'Готовим файл…' : 'Скачать JPEG'}
                  <span className="mono btn__size">до 2 МБ</span>
                </button>
                <button type="button" className="btn btn--ghost" onClick={() => exportCover('png')} disabled={busy}>
                  PNG
                </button>
              </div>
              <div className="actions__foot">
                <button type="button" className="link-btn" onClick={reset}>
                  Сбросить всё
                </button>
                <button type="button" className="link-btn" onClick={() => onOpenPaywall('features')}>
                  {account.pro ? 'PRO активен' : 'Что даёт PRO →'}
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </section>
  )
}
