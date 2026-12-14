import { useState } from 'react'
import {
  buildLocalPlan,
  getEndpoint,
  getInviteCode,
  normalizeInviteCode,
  normalizePlan,
  requestAiPlan,
  saveEndpoint,
  saveInviteCode,
} from '../lib/ai.js'

const EXAMPLES = [
  {
    label: 'Крипта · CTR',
    prompt:
      'Сделай яркую обложку про заработок на крипте: тёмный город, заголовок большими жёлтыми буквами, сильный контраст и градиент.',
  },
  {
    label: 'Shorts · фитнес',
    prompt:
      'Вертикальная обложка для Shorts про тренировки: портрет, кислотно-зелёный заголовок «ТЕЛО ЗА 30 ДНЕЙ», крупная обводка, тёмный низ.',
  },
  {
    label: 'Кино · путешествие',
    prompt:
      'Атмосферная кинематографичная обложка о путешествии по северу: горы, антиква, тёплый цвет, мягкая тень, виньетка.',
  },
  {
    label: 'Неон · музыка',
    prompt:
      'Ночной неоновый клип: город, холодные тени, розовое свечение вокруг текста, широкий шрифт, заголовок «ПОСЛЕ ПОЛУНОЧИ».',
  },
  {
    label: 'Обзор · чисто',
    prompt:
      'Чистая обложка для обучающего видео про нейросети: светлый нейтральный кадр, аккуратная тень, спокойная типографика, без визуального шума.',
  },
]

export default function AiAssistant({ state, onApply, onOpenTab }) {
  const [prompt, setPrompt] = useState('')
  const [code, setCode] = useState(() => getInviteCode())
  const [endpoint, setEndpoint] = useState(() => getEndpoint())
  const [showSettings, setShowSettings] = useState(() => !getEndpoint())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  async function generate() {
    const text = prompt.trim()
    if (!text) {
      setError('Опишите, какую обложку нужно собрать.')
      return
    }
    const normalizedCode = normalizeInviteCode(code)
    setCode(normalizedCode)
    setBusy(true)
    setError('')
    setResult(null)
    try {
      saveEndpoint(endpoint.trim())
      saveInviteCode(normalizedCode)
      let data
      if (endpoint.trim()) {
        if (!normalizedCode) throw new Error('Введите инвайт-код доступа к ИИ.')
        data = await requestAiPlan(text, {
          code: normalizedCode,
          endpoint: endpoint.trim(),
          format: state.format,
        })
      } else {
        data = { ...buildLocalPlan(text), source: 'demo' }
      }
      const patch = normalizePlan(data.plan)
      if (!Object.keys(patch).length) {
        throw new Error('В ответе не оказалось настроек, которые можно применить.')
      }
      onApply(patch)
      setResult({
        title: patch.title || '',
        rationale: data.rationale || 'План применён к редактору.',
        source: data.source || 'ai',
        model: data.model || '',
        remaining: data.remaining,
        limit: data.limit,
        warning: data.warning || '',
      })
    } catch (requestError) {
      // Не оставляем пользователя без результата: применяем локальный план,
      // но честно показываем, что случилось с ИИ.
      const local = buildLocalPlan(text)
      const patch = normalizePlan(local.plan)
      if (Object.keys(patch).length) {
        onApply(patch)
        setResult({
          title: patch.title || '',
          rationale: local.rationale,
          source: 'demo',
          model: '',
          fallback: true,
          warning: requestError.message || 'ИИ недоступен.',
        })
      } else {
        setError(requestError.message || 'Не удалось собрать обложку.')
      }
    } finally {
      setBusy(false)
    }
  }

  const connected = Boolean(endpoint.trim())

  return (
    <div className="ai">
      <div className="ai__intro">
        <span className="ai__badge mono">{connected ? 'LLM · JSON' : 'DEMO · БЕЗ API'}</span>
        <p>
          Опишите идею словами. Ассистент вернёт не картинку, а готовый JSON-план: фон, текст,
          фильтры, типографику и слои. Редактор сам применит настройки.
        </p>
      </div>

      <label className="field">
        <span>Что собрать</span>
        <textarea
          value={prompt}
          rows={4}
          maxLength={600}
          placeholder="Например: яркая обложка про заработок на крипте, тёмный город, жёлтый заголовок крупными буквами, градиент и сильный контраст"
          onChange={(event) => setPrompt(event.target.value)}
        />
      </label>

      <div className="ai__examples">
        {EXAMPLES.map((example) => (
          <button
            key={example.label}
            type="button"
            className="ai__example"
            onClick={() => setPrompt(example.prompt)}
          >
            {example.label}
          </button>
        ))}
      </div>

      <div className="ai__access">
        <div className="ai__access-head">
          <span className="mono">Доступ</span>
          <button type="button" className="link-btn" onClick={() => setShowSettings((value) => !value)}>
            {showSettings ? 'Скрыть настройки' : 'Настроить API'}
          </button>
        </div>
        <label className="field">
          <span>Инвайт-код</span>
          <input
            type="text"
            value={code}
            placeholder="CC-XXXX-XXXX"
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
            onBlur={() => setCode(normalizeInviteCode(code))}
          />
        </label>
        {showSettings && (
          <label className="field">
            <span>Адрес прокси (Cloudflare Worker)</span>
            <input
              type="url"
              value={endpoint}
              placeholder="https://covercraft-ai.example.workers.dev/api/ai"
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => setEndpoint(event.target.value)}
            />
          </label>
        )}
        <p className="ai__hint mono">
          {connected
            ? 'Ключ LLM хранится только в Worker. В браузере — лишь инвайт-код.'
            : 'Прокси не подключён: работает локальный демо-план. Ключ API в браузер не попадает.'}
        </p>
        <button
          type="button"
          className="link-btn ai__admin-link"
          onClick={() => {
            window.location.hash = '#admin'
          }}
        >
          Админ-панель кодов →
        </button>
      </div>

      <button
        type="button"
        className={`ai-btn ${busy ? 'is-busy' : ''}`}
        onClick={generate}
        disabled={busy}
        data-demo="ai-go"
      >
        <span className="ai-btn__glow" aria-hidden />
        <span className="ai-btn__inner">
          <span className="ai-btn__spark" aria-hidden>
            <svg viewBox="0 0 24 24" width="18" height="18">
              <path d="M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4z" fill="currentColor" />
              <path d="M19 2l.8 2.2L22 5l-2.2.8L19 8l-.8-2.2L16 5l2.2-.8z" fill="currentColor" opacity=".7" />
            </svg>
          </span>
          <span className="ai-btn__label">
            {busy ? 'Собираем план' : connected ? 'Собрать с нейросетью' : 'Собрать с ИИ'}
            {busy && <span className="ai-btn__dots" aria-hidden><i /><i /><i /></span>}
          </span>
          <span className="ai-btn__tag mono">{connected ? 'LLM → JSON' : 'демо · локально'}</span>
        </span>
      </button>

      {error && (
        <p className="ai__error" role="alert">
          {error}
        </p>
      )}

      {result && (
        <div className="ai__result">
          <div className="ai__result-top">
            <span className="mono ai__source">
              {result.fallback
                ? 'demo · фолбэк'
                : result.source === 'fallback'
                  ? 'резервный план'
                  : result.source === 'demo'
                    ? 'demo'
                    : result.model || 'llm'}
            </span>
            {Number.isFinite(result.remaining) && (
              <span className="mono">осталось {result.remaining} из {result.limit}</span>
            )}
          </div>
          {result.fallback && (
            <p className="ai__warn">
              ИИ сейчас недоступен, поэтому применён локальный план. {result.warning}
            </p>
          )}
          {!result.fallback && result.warning && <p className="ai__warn">{result.warning}</p>}
          {result.title && <strong>{result.title}</strong>}
          <p>{result.rationale}</p>
          <div className="ai__result-actions">
            <button type="button" className="link-btn" onClick={() => onOpenTab?.('text')}>
              Открыть типографику →
            </button>
            <button type="button" className="link-btn" onClick={generate} disabled={busy}>
              {result.fallback ? 'Повторить с ИИ' : 'Ещё вариант'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
