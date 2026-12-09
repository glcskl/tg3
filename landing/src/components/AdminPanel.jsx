import { useCallback, useEffect, useState } from 'react'
import { adminCreateCode, adminDeleteCode, adminListCodes, adminLogin, adminRevokeCode } from '../lib/admin.js'
import { getEndpoint } from '../lib/ai.js'

const PASSWORD_KEY = 'covercraft.admin.password.v1'

function readPassword() {
  try {
    return sessionStorage.getItem(PASSWORD_KEY) || ''
  } catch {
    return ''
  }
}

function formatDate(value) {
  if (!value) return '—'
  try {
    return new Date(value).toLocaleDateString('ru-RU')
  } catch {
    return '—'
  }
}

export default function AdminPanel() {
  const [visible, setVisible] = useState(() => window.location.hash === '#admin')
  const [password, setPassword] = useState(readPassword)
  const [authed, setAuthed] = useState(false)
  const [codes, setCodes] = useState([])
  const [label, setLabel] = useState('')
  const [limit, setLimit] = useState(10)
  const [days, setDays] = useState(30)
  const [created, setCreated] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const onHash = () => setVisible(window.location.hash === '#admin')
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const close = useCallback(() => {
    setVisible(false)
    setError('')
    setCreated(null)
    if (window.location.hash === '#admin') {
      history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
    }
  }, [])

  useEffect(() => {
    if (!visible) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [visible, close])

  const loadCodes = useCallback(async (pass = password) => {
    const data = await adminListCodes(pass)
    setCodes(Array.isArray(data.codes) ? data.codes : [])
  }, [password])

  async function login() {
    if (!password.trim()) {
      setError('Введите мастер-пароль.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await adminLogin(password.trim())
      try {
        sessionStorage.setItem(PASSWORD_KEY, password.trim())
      } catch {
        /* приватный режим */
      }
      setAuthed(true)
      await loadCodes(password.trim())
    } catch (loginError) {
      setError(loginError.message || 'Не удалось войти.')
    } finally {
      setBusy(false)
    }
  }

  async function createCode() {
    setBusy(true)
    setError('')
    setCreated(null)
    try {
      const data = await adminCreateCode(password, {
        label: label.trim() || 'Без названия',
        limit: Number(limit) || 10,
        expiresInDays: Number(days) || 0,
      })
      setCreated(data.code)
      setLabel('')
      await loadCodes()
    } catch (createError) {
      setError(createError.message || 'Не удалось создать код.')
    } finally {
      setBusy(false)
    }
  }

  async function revoke(id) {
    setBusy(true)
    setError('')
    try {
      await adminRevokeCode(password, id)
      await loadCodes()
    } catch (revokeError) {
      setError(revokeError.message || 'Не удалось заблокировать код.')
    } finally {
      setBusy(false)
    }
  }

  async function remove(id) {
    setBusy(true)
    setError('')
    try {
      await adminDeleteCode(password, id)
      await loadCodes()
    } catch (removeError) {
      setError(removeError.message || 'Не удалось удалить код.')
    } finally {
      setBusy(false)
    }
  }

  async function copy(value) {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      /* clipboard может быть недоступен */
    }
  }

  if (!visible) return null

  const endpoint = getEndpoint()

  return (
    <div className="modal admin" role="dialog" aria-modal="true" aria-labelledby="admin-title">
      <button type="button" className="modal__backdrop" aria-label="Закрыть" onClick={close} />
      <div className="modal__card modal__card--wide">
        <button type="button" className="modal__close" aria-label="Закрыть" onClick={close}>
          ×
        </button>

        <p className="eyebrow">
          <span className="eyebrow__rule" aria-hidden />
          admin / доступ
        </p>
        <h2 id="admin-title" className="display modal__title">
          Коды <em>доступа</em>
        </h2>
        <p className="modal__lede">
          Мастер-пароль и ключ LLM живут только в Cloudflare Worker. Панель создаёт инвайт-коды с
          лимитом запросов и позволяет блокировать их в один клик.
        </p>

        {!endpoint ? (
          <div className="admin__setup">
            <strong>Прокси ещё не подключён</strong>
            <p>
              Откройте вкладку «ИИ-сборка» → «Настроить API» и укажите адрес Worker. После
              деплоя backend из папки <code>server/cloudflare-worker</code> здесь появится вход.
            </p>
          </div>
        ) : !authed ? (
          <form
            className="admin__login"
            onSubmit={(event) => {
              event.preventDefault()
              login()
            }}
          >
            <label className="field">
              <span>Мастер-пароль</span>
              <input
                type="password"
                value={password}
                autoComplete="current-password"
                placeholder="••••••••"
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            <button type="submit" className="btn btn--solid btn--wide" disabled={busy}>
              {busy ? 'Проверяем…' : 'Войти в панель'}
            </button>
            <p className="admin__endpoint mono">endpoint: {endpoint}</p>
          </form>
        ) : (
          <div className="admin__body">
            <div className="admin__create">
              <div className="group__head">
                <span>Новый код</span>
                <span className="mono">выдаётся один раз</span>
              </div>
              <div className="admin__create-grid">
                <label className="field">
                  <span>Кому / метка</span>
                  <input
                    type="text"
                    value={label}
                    maxLength={40}
                    placeholder="Например: Анна, тест"
                    onChange={(event) => setLabel(event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Лимит запросов</span>
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    value={limit}
                    onChange={(event) => setLimit(event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Срок, дней</span>
                  <input
                    type="number"
                    min={0}
                    max={3650}
                    value={days}
                    onChange={(event) => setDays(event.target.value)}
                  />
                </label>
              </div>
              <button type="button" className="btn btn--solid btn--wide" onClick={createCode} disabled={busy}>
                {busy ? 'Создаём…' : 'Создать инвайт-код'}
              </button>
            </div>

            {created && (
              <div className="admin__created">
                <span className="mono">код создан · сохраните сейчас</span>
                <strong>{created}</strong>
                <button type="button" className="link-btn" onClick={() => copy(created)}>
                  Скопировать
                </button>
              </div>
            )}

            {error && (
              <p className="ai__error" role="alert">
                {error}
              </p>
            )}

            <div className="admin__list">
              <div className="group__head">
                <span>Выданные коды</span>
                <button type="button" className="link-btn" onClick={() => loadCodes()} disabled={busy}>
                  Обновить
                </button>
              </div>
              {!codes.length ? (
                <p className="admin__empty mono">Пока ни одного кода.</p>
              ) : (
                <div className="admin__rows">
                  {codes.map((code) => {
                    const exhausted = code.used >= code.limit
                    const expired = code.expiresAt && new Date(code.expiresAt).getTime() < Date.now()
                    const status = code.revoked ? 'заблокирован' : exhausted ? 'исчерпан' : expired ? 'истёк' : 'активен'
                    return (
                      <article key={code.id} className={`admin-row ${code.revoked || exhausted || expired ? 'is-off' : ''}`}>
                        <div className="admin-row__main">
                          <strong>
                            {code.label || 'Без названия'} <span className="mono">{code.preview}</span>
                          </strong>
                          <span className="mono">
                            {code.used} / {code.limit} · до {formatDate(code.expiresAt)}
                          </span>
                        </div>
                        <span className={`admin-row__status mono is-${status}`}>{status}</span>
                        <div className="admin-row__actions">
                          {!code.revoked && (
                            <button type="button" className="link-btn" onClick={() => revoke(code.id)} disabled={busy}>
                              Блокировать
                            </button>
                          )}
                          <button type="button" className="link-btn" onClick={() => remove(code.id)} disabled={busy}>
                            Удалить
                          </button>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {error && !authed && (
          <p className="ai__error" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
