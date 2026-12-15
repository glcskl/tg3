import { useEffect, useMemo, useState } from 'react'
import { FONTS, FONT_GROUPS, fontById } from '../lib/presets.js'
import { fontStack, warmFonts } from '../lib/render.js'

const SAMPLE = 'Съешь ещё этих мягких булок'

export default function FontLibrary({ value, onSelect, disabled = false }) {
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState('Все')

  useEffect(() => {
    warmFonts()
  }, [])

  const items = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('ru')
    return FONTS.filter((font) => {
      if (group !== 'Все' && font.group !== group) return false
      if (!needle) return true
      return `${font.name} ${font.group} ${font.note}`.toLocaleLowerCase('ru').includes(needle)
    })
  }, [group, query])

  const active = fontById(value)

  return (
    <div className="font-library">
      <div className="font-library__head">
        <div>
          <span className="mono">библиотека · {FONTS.length} гарнитур</span>
          <h3>Шрифты с живыми образцами</h3>
          <p>
            Выберите гарнитуру — образец и обложка обновятся сразу. Все файлы лежат в репозитории и
            работают без интернета.
          </p>
        </div>
        <span className="mono font-library__count">
          {items.length} / {FONTS.length}
        </span>
      </div>

      <label className="field field--compact font-library__search">
        <span>Поиск по названию или группе</span>
        <input
          type="search"
          value={query}
          placeholder="Например: антиква, mono, PT Sans"
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>

      <div className="font-library__filters" role="group" aria-label="Группы шрифтов">
        {['Все', ...FONT_GROUPS].map((item) => (
          <button
            key={item}
            type="button"
            className={`chip ${group === item ? 'is-active' : ''}`}
            aria-pressed={group === item}
            onClick={() => setGroup(item)}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="font-library__current mono">
        Выбрано: <strong>{active.name}</strong> · {active.note}
      </div>

      <div className="font-library__grid">
        {items.map((font) => (
          <button
            key={font.id}
            type="button"
            className={`font-sample ${value === font.id ? 'is-active' : ''}`}
            style={{ '--sample-font': fontStack(font.id), '--sample-weight': font.weight }}
            disabled={disabled}
            aria-pressed={value === font.id}
            onClick={() => onSelect(font.id)}
          >
            <span className="font-sample__meta">
              <strong>{font.name}</strong>
              <span className="mono">{font.group}</span>
            </span>
            <span className="font-sample__text">{SAMPLE}</span>
            <span className="font-sample__note mono">{font.note}</span>
          </button>
        ))}
        {!items.length && <p className="font-library__empty">Ничего не нашлось — попробуйте другой запрос.</p>}
      </div>

      <div className="font-library__foot mono">
        <span>Локальные WOFF2 · кириллица и латиница · SIL OFL / Apache / UFL</span>
        <a href={`${import.meta.env.BASE_URL}fonts/README.md`} target="_blank" rel="noreferrer">
          источники и лицензии ↗
        </a>
      </div>
    </div>
  )
}
