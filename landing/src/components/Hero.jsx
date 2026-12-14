import { useEffect, useRef, useState } from 'react'
import { BASE_STATE, photoById } from '../lib/presets.js'
import { loadImage, renderToCanvas, warmFonts } from '../lib/render.js'

const RAW = {
  temp: 0, contrast: 1, saturation: 1, brightness: 1, darken: 0, vignette: 0, grain: 0,
  title: '', subtitle: '', frame: 'none',
}

const SHOWCASE = [
  {
    name: 'Ночной город', photo: 'city', title: 'После полуночи', subtitle: 'Новый трек · премьера',
    chips: ['Холодный свет −26', 'Неон · розовый', 'Unbounded 900', 'Оценка 94/100'],
    style: { font: 'unbounded', effect: 'neon', position: 'bottom', align: 'left', temp: -0.26, contrast: 1.18, saturation: 1.1, darken: 0.54, vignette: 0.3 },
  },
  {
    name: 'Тихий кадр', photo: 'mountains', title: 'Тихая дорога', subtitle: 'Дневник одного путешествия',
    chips: ['Тёплый тон +14', 'Мягкая тень', 'Playfair Display', 'Оценка 91/100'],
    style: { font: 'playfair', effect: 'shadow', position: 'bottom', align: 'left', temp: 0.14, contrast: 1.04, saturation: 0.92, darken: 0.46, vignette: 0.2 },
  },
  {
    name: 'Киножурнал', photo: 'forest', title: 'Северный лес', subtitle: 'Фильм второй',
    chips: ['Плёнка · зерно', 'Плашка под текст', 'Oswald · капс', 'Оценка 89/100'],
    style: { font: 'oswald', effect: 'plate', position: 'bottom', align: 'left', frame: 'bars', temp: 0.18, contrast: 1.06, saturation: 0.78, darken: 0.12, titleColor: '#17140F', subtitleColor: '#17140F' },
  },
]

const PHASES = ['Исходник', 'Цвет', 'Типографика', 'Готово']

export default function Hero() {
  const canvasRef = useRef(null)
  const imagesRef = useRef({})
  const stageRef = useRef(null)
  const [ready, setReady] = useState(false)
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState(0)

  useEffect(() => {
    let alive = true
    const ids = [...new Set(SHOWCASE.map((s) => s.photo))]
    Promise.all([
      warmFonts(),
      ...ids.map(async (id) => {
        imagesRef.current[id] = await loadImage(`${import.meta.env.BASE_URL}${photoById(id).src}`)
      }),
    ])
      .then(() => alive && setReady(true))
      .catch(() => alive && setReady(true))
    return () => { alive = false }
  }, [])

  // phase timeline per slide: raw → color → type → done → next slide
  useEffect(() => {
    if (!ready) return undefined
    setPhase(0)
    const t = [900, 2000, 3100].map((ms, i) => setTimeout(() => setPhase(i + 1), ms))
    const next = setTimeout(() => setIndex((v) => (v + 1) % SHOWCASE.length), 6600)
    return () => { t.forEach(clearTimeout); clearTimeout(next) }
  }, [index, ready])

  useEffect(() => {
    if (!ready) return
    const item = SHOWCASE[index]
    const img = imagesRef.current[item.photo]
    if (!img || !canvasRef.current) return
    const full = { ...BASE_STATE, ...item.style, title: item.title, subtitle: item.subtitle }
    let state = { ...full, ...RAW }
    if (phase >= 1) state = { ...full, title: '', subtitle: '', frame: 'none' }
    if (phase >= 2) state = full
    renderToCanvas(canvasRef.current, state, img, { watermark: false })
  }, [phase, index, ready])

  const onMove = (e) => {
    const el = stageRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    el.style.setProperty('--rx', `${(-y * 6).toFixed(2)}deg`)
    el.style.setProperty('--ry', `${(x * 8).toFixed(2)}deg`)
    el.style.setProperty('--gx', `${(x + 0.5) * 100}%`)
    el.style.setProperty('--gy', `${(y + 0.5) * 100}%`)
  }
  const onLeave = () => {
    stageRef.current?.style.setProperty('--rx', '0deg')
    stageRef.current?.style.setProperty('--ry', '0deg')
  }

  const item = SHOWCASE[index]

  return (
    <section className="hero2" id="top">
      <div className="hero2__glow" aria-hidden />
      <div className="container hero2__head">
        <p className="eyebrow hero2__eyebrow">
          <span className="eyebrow__rule" aria-hidden />
          Веб-сервис обложек · 16:9 и 9:16 · ИИ-сборка
        </p>
        <h1 className="display hero2__title">
          <span className="hero2__line">Обложка, на которую</span>
          <span className="hero2__line"><em className="hero2__em">кликают</em><span className="hero__dot">.</span> За минуту.</span>
        </h1>
        <p className="lede hero2__lede">
          Опишите идею словами — CoverCraft подберёт цвет, шрифт и композицию, проверит читаемость
          и отдаст готовый файл. Прямо в браузере, без установки.
        </p>
        <div className="hero2__actions">
          <a className="btn btn--solid btn--lg magnetic" href="#editor" data-demo="hero-cta">
            Собрать обложку <span className="btn__arrow" aria-hidden>→</span>
          </a>
          <a className="hero2__ai magnetic" href="#editor" data-demo="hero-ai">
            <span className="hero2__ai-star" aria-hidden>✦</span> Попробовать ИИ-сборку
          </a>
        </div>
      </div>

      <div className="container">
        <div className="hero2__stage" ref={stageRef} onMouseMove={onMove} onMouseLeave={onLeave}>
          <div className="hero2__window">
            <div className="hero2__bar">
              <span className="hero2__dots" aria-hidden><i /><i /><i /></span>
              <span className="mono">covercraft · {item.name}</span>
              <span className="mono hero2__res">1280 × 720</span>
            </div>
            <div className="hero2__canvas">
              <canvas ref={canvasRef} width={1280} height={720} aria-label={`Пример: ${item.name}`} />
              <span key={`${index}-${phase}`} className="hero2__scan" aria-hidden />
              <span className="hero2__shine" aria-hidden />
              {phase >= 3 && (
                <span className="hero2__score" key={`s${index}`}>
                  <b>{item.chips[3].match(/\d+/)[0]}</b>/100 · читается в ленте
                </span>
              )}
            </div>
            <ol className="hero2__phases mono" aria-hidden>
              {PHASES.map((p, i) => (
                <li key={p} className={phase >= i ? 'is-on' : ''}><i />{p}</li>
              ))}
            </ol>
          </div>

          {item.chips.slice(0, 3).map((chip, i) => (
            <span
              key={`${index}-${chip}`}
              className={`hero2__chip hero2__chip--${i} ${phase >= Math.min(i + 1, 2) ? 'is-on' : ''}`}
            >
              {chip}
            </span>
          ))}
        </div>
      </div>

      <div className="hero__foot container">
        <span className="mono">Фото не покидает браузер</span>
        <span className="hero__foot-line" aria-hidden />
        <span className="mono">JPEG / PNG · до 2 МБ · safe zone YouTube / Shorts / TikTok</span>
      </div>
    </section>
  )
}
