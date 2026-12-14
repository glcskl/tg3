import { useEffect, useRef, useState } from 'react'
import { BASE_STATE, photoById } from '../lib/presets.js'
import { loadImage, renderToCanvas, warmFonts } from '../lib/render.js'

const SHOWCASE = [
  {
    preset: 'quiet',
    name: 'Тихий кадр',
    photo: 'mountains',
    title: 'Тихая дорога',
    subtitle: 'Дневник одного путешествия',
    style: {
      font: 'playfair',
      effect: 'shadow',
      position: 'bottom',
      align: 'left',
      frame: 'none',
      temp: 0.14,
      contrast: 1.04,
      saturation: 0.92,
      darken: 0.46,
    },
  },
  {
    preset: 'night',
    name: 'Ночной город',
    photo: 'city',
    title: 'После полуночи',
    subtitle: 'Новый трек · премьера',
    style: {
      font: 'unbounded',
      effect: 'neon',
      position: 'bottom',
      align: 'left',
      frame: 'none',
      temp: -0.26,
      contrast: 1.18,
      saturation: 1.1,
      darken: 0.54,
    },
  },
  {
    preset: 'film',
    name: 'Киножурнал',
    photo: 'forest',
    title: 'Северный лес',
    subtitle: 'Фильм второй',
    style: {
      font: 'oswald',
      effect: 'plate',
      position: 'bottom',
      align: 'left',
      frame: 'bars',
      temp: 0.18,
      contrast: 1.06,
      saturation: 0.78,
      darken: 0.12,
      titleColor: '#17140F',
      subtitleColor: '#17140F',
    },
  },
  {
    preset: 'polaroid',
    name: 'Поляроид',
    photo: 'portrait',
    title: 'Лето, двор',
    subtitle: 'Плёнка 400',
    style: {
      font: 'playfair',
      effect: 'shadow',
      position: 'bottom',
      align: 'center',
      frame: 'polaroid',
      temp: 0.26,
      contrast: 0.98,
      saturation: 0.86,
      darken: 0,
      titleColor: '#17140F',
      subtitleColor: '#17140F',
    },
  },
]

export default function Hero() {
  const canvasRef = useRef(null)
  const imagesRef = useRef({})
  const pausedRef = useRef(false)
  const [index, setIndex] = useState(0)
  const [fading, setFading] = useState(false)
  const [ready, setReady] = useState(false)
  const [stage, setStage] = useState(0)
  const [loaded, setLoaded] = useState(0)
  const tiltRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    warmFonts().then(() => {
      if (!cancelled) setReady(true)
    })
    const ids = [...new Set(SHOWCASE.map((item) => item.photo))]
    Promise.all(
      ids.map(async (id) => {
        const img = await loadImage(`${import.meta.env.BASE_URL}${photoById(id).src}`)
        imagesRef.current[id] = img
        if (!cancelled) setLoaded((n) => n + 1)
      }),
    ).catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!ready) return undefined
    const timer = window.setInterval(() => {
      if (!pausedRef.current) setIndex((value) => (value + 1) % SHOWCASE.length)
    }, 5200)
    return () => window.clearInterval(timer)
  }, [ready])

  useEffect(() => {
    if (!ready) return undefined
    const item = SHOWCASE[index]
    const img = imagesRef.current[item.photo]
    if (!img) return undefined
    setFading(true)
    const timer = window.setTimeout(() => {
      renderToCanvas(
        canvasRef.current,
        { ...BASE_STATE, ...item.style, title: item.title, subtitle: item.subtitle },
        img,
        { watermark: false },
      )
      setFading(false)
    }, 240)
    setStage(0)
    const stepTimers = [700, 1500, 2300].map((ms, i) => window.setTimeout(() => setStage(i + 1), ms))
    return () => {
      window.clearTimeout(timer)
      stepTimers.forEach((t) => window.clearTimeout(t))
    }
  }, [index, ready, Boolean(imagesRef.current[SHOWCASE[index].photo]), loaded > 0])

  const onTilt = (event) => {
    const el = tiltRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const x = (event.clientX - r.left) / r.width - 0.5
    const y = (event.clientY - r.top) / r.height - 0.5
    el.style.setProperty('--rx', `${(-y * 8).toFixed(2)}deg`)
    el.style.setProperty('--ry', `${(x * 10).toFixed(2)}deg`)
    el.style.setProperty('--gx', `${(x + 0.5) * 100}%`)
    el.style.setProperty('--gy', `${(y + 0.5) * 100}%`)
  }
  const resetTilt = () => {
    const el = tiltRef.current
    if (!el) return
    el.style.setProperty('--rx', '0deg')
    el.style.setProperty('--ry', '0deg')
  }

  return (
    <section className="hero" id="top">
      <div className="container hero__grid">
        <div className="hero__copy">
          <p className="eyebrow">
            <span className="eyebrow__rule" aria-hidden />
            Веб-сервис обложек · 16:9 и 9:16
          </p>

          <h1 className="display hero__title">
            Обложка,
            <br />
            на которую <em className="hero__em">кликают</em>
            <span className="hero__dot">.</span>
          </h1>

          <p className="lede">
            CoverCraft собирает превью для видео за минуты, а не за вечер. Пресеты, типографика,
            цветокоррекция и проверка композиции — в одном окне браузера.
          </p>

          <div className="hero__actions">
            <a className="btn btn--solid magnetic" href="#editor" data-demo="hero-cta">
              Собрать обложку
              <span className="btn__arrow" aria-hidden>
                →
              </span>
            </a>
            <a className="btn btn--ghost magnetic" href="#presets">
              Смотреть пресеты
            </a>
          </div>

          <ul className="hero__meta">
            <li>Без установки</li>
            <li>Фото не покидает браузер</li>
            <li>Шрифты SIL OFL</li>
          </ul>
        </div>

        <div className="hero__art">
          <figure
            ref={tiltRef}
            className="cover-card is-tilt"
            onMouseMove={onTilt}
            onMouseEnter={() => {
              pausedRef.current = true
            }}
            onMouseLeave={() => {
              pausedRef.current = false
              resetTilt()
            }}
          >
            <span className="cover-card__shine" aria-hidden />
            <div className="cover-card__frame">
              <canvas
                ref={canvasRef}
                className={`cover-card__canvas ${fading ? 'is-fading' : ''}`}
                width={1280}
                height={720}
                aria-label={`Пример обложки в пресете «${SHOWCASE[index].name}»`}
              />
              <span className="cover-card__badge">1280 × 720</span>
              <span className="cover-card__index mono">0{index + 1}</span>
              <span key={index} className="cover-card__scan" aria-hidden />
            </div>
            <ol className="build-steps mono" aria-hidden>
              {['фото', 'цвет', 'текст', 'готово'].map((label, i) => (
                <li key={label} className={stage >= i ? 'is-on' : ''}>
                  <i />
                  {label}
                </li>
              ))}
            </ol>
            <figcaption className="cover-card__caption">
              <span className="mono">{SHOWCASE[index].name}</span>
              <span className="mono dim">живой рендер · меняется сам</span>
            </figcaption>
          </figure>

          <div className="hero__note">
            <span className="mono">01</span>
            <p>
              Это не скриншот. Превью справа рисуется в браузере тем же движком, что и в редакторе
              ниже.
            </p>
          </div>
        </div>
      </div>

      <div className="hero__foot container">
        <span className="mono">Прокрутите — редактор сразу под заголовком</span>
        <span className="hero__foot-line" aria-hidden />
        <span className="mono">JPEG / PNG · до 2 МБ</span>
      </div>
    </section>
  )
}
