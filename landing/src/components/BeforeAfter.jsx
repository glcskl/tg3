import { useEffect, useRef, useState } from 'react'
import { BASE_STATE, photoById } from '../lib/presets.js'
import { loadImage, renderToCanvas, warmFonts } from '../lib/render.js'

const AFTER = {
  ...BASE_STATE,
  photo: 'portrait',
  title: 'ТЕЛО ЗА 30 ДНЕЙ',
  subtitle: 'Программа без зала',
  font: 'unbounded',
  effect: 'outline',
  position: 'bottom',
  align: 'left',
  temp: 0.06,
  contrast: 1.16,
  saturation: 1.08,
  darken: 0.5,
  vignette: 0.32,
  titleColor: '#D4FF3A',
}

const BEFORE = {
  ...BASE_STATE,
  photo: 'portrait',
  title: 'тело за 30 дней',
  subtitle: '',
  font: 'playfair',
  effect: 'none',
  position: 'center',
  align: 'center',
  temp: 0,
  contrast: 1,
  saturation: 1,
  darken: 0,
  vignette: 0,
  grain: 0,
  titleSize: 0.55,
  titleColor: '#FFFFFF',
}

export default function BeforeAfter() {
  const beforeRef = useRef(null)
  const afterRef = useRef(null)
  const wrapRef = useRef(null)
  const [pos, setPos] = useState(50)
  const [touched, setTouched] = useState(false)
  const dragging = useRef(false)

  useEffect(() => {
    let alive = true
    Promise.all([warmFonts(), loadImage(`${import.meta.env.BASE_URL}${photoById('portrait').src}`)])
      .then(([, img]) => {
        if (!alive) return
        renderToCanvas(beforeRef.current, BEFORE, img, { watermark: false })
        renderToCanvas(afterRef.current, AFTER, img, { watermark: false })
      })
      .catch(() => {})
    return () => { alive = false }
  }, [])

  // idle hint: gentle sweep until the user grabs the handle
  useEffect(() => {
    if (touched) return undefined
    let raf
    const t0 = performance.now()
    const tick = (now) => {
      const t = (now - t0) / 1000
      setPos(50 + Math.sin(t * 0.9) * 22)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [touched])

  const setFrom = (clientX) => {
    const r = wrapRef.current.getBoundingClientRect()
    setPos(Math.min(98, Math.max(2, ((clientX - r.left) / r.width) * 100)))
  }

  return (
    <section className="section ba" id="before-after">
      <div className="container">
        <div className="section-head section-head--split">
          <div>
            <p className="eyebrow">
              <span className="eyebrow__rule" aria-hidden />
              до / после
            </p>
            <h2 className="display section-head__title">
              Тот же кадр. <em>Другой CTR.</em>
            </h2>
          </div>
          <p className="section-head__lede">
            Слева — фото с текстом «как получилось». Справа — то же фото после одной ИИ-сборки:
            контраст, шрифт, обводка и позиция под ленту. Потяните шторку.
          </p>
        </div>

        <div
          className="ba__frame"
          ref={wrapRef}
          style={{ '--pos': `${pos}%` }}
          data-demo="before-after"
          onPointerDown={(e) => {
            dragging.current = true
            setTouched(true)
            e.currentTarget.setPointerCapture(e.pointerId)
            setFrom(e.clientX)
          }}
          onPointerMove={(e) => dragging.current && setFrom(e.clientX)}
          onPointerUp={() => { dragging.current = false }}
          onPointerEnter={() => setTouched(true)}
        >
          <canvas ref={afterRef} width={1280} height={720} className="ba__img" aria-label="После" />
          <div className="ba__before">
            <canvas ref={beforeRef} width={1280} height={720} className="ba__img" aria-label="До" />
          </div>
          <span className="ba__tag ba__tag--l mono">до · 2 ч в редакторе</span>
          <span className="ba__tag ba__tag--r mono">после · 40 секунд</span>
          <span className="ba__handle" aria-hidden>
            <i>‹</i><i>›</i>
          </span>
        </div>

        <div className="ba__stats">
          <div><b data-count="3">×3</b><span>заметнее в ленте на телефоне</span></div>
          <div><b>40 с</b><span>от идеи до готового JPEG</span></div>
          <div><b>0</b><span>фото, отправленных на сервер</span></div>
        </div>
      </div>
    </section>
  )
}
