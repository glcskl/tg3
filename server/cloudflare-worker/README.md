# CoverCraft AI proxy (Cloudflare Worker)

Текущий деплой: `https://covercraft-ai.glcskl.workers.dev/api/ai`. KV namespace уже создан,
его id прописан в `wrangler.toml`; секреты `OPENAI_API_KEY` и `ADMIN_PASSWORD` загружены в
Cloudflare.

Статический GitHub Pages не умеет безопасно хранить API-ключи: всё, что попало в JS-бандл,
считается публичным. Этот Worker — единственное место, где живёт ключ LLM. Браузер отправляет
только инвайт-код, а Worker проверяет лимит, вызывает OpenAI/Gemini и возвращает JSON-план
настроек редактора.

## Что умеет

- `POST /api/ai` — принимает `{ prompt, format }`, заголовок `X-Invite-Code`.
  Возвращает `{ plan, rationale, model, remaining, limit }`.
- `POST /api/admin/login` — проверка мастер-пароля.
- `GET /api/admin/codes` — список инвайт-кодов (без самих кодов, только превью).
- `POST /api/admin/codes` — создать код `{ label, limit, expiresInDays }`.
  Полный код возвращается один раз.
- `POST /api/admin/codes/revoke` — заблокировать код `{ id }`.
- `POST /api/admin/codes/delete` — удалить код `{ id }`.
- `GET /api/health` — состояние конфигурации.

Все админ-запросы требуют заголовок `X-Admin-Password`.

## Схема безопасности

```
Браузер (GitHub Pages)
  │  X-Invite-Code: CC-XXXX-XXXX
  ▼
Cloudflare Worker
  ├─ rate limit по IP (KV, окно 1 минута)
  ├─ SHA-256(code) → запись в KV
  ├─ проверка revoked / expiresAt / used < limit
  ├─ вызов OpenAI или Gemini (ключ только в secret)
  ├─ used += 1 только после успешного ответа
  └─ JSON-план → браузер
```

- В репозитории нет ни ключа LLM, ни мастер-пароля.
- В KV хранится SHA-256 инвайт-кода, а не сам код. Показать код повторно невозможно.
- Промпт ограничен 600 символами, ответ — JSON. Никаких файлов и изображений через Worker
  не передаётся: рендер остаётся в браузере.
- `ALLOWED_ORIGIN` ограничивает CORS. Для локальной разработки добавьте
  `http://localhost:5173` в список.
- Учитывайте, что Cloudflare KV не транзакционен. При экстремальном параллелизме два запроса
  могут прочитать один `used`. Для жёсткого биллинга замените KV на Durable Object или D1.

## Установка

```bash
cd server/cloudflare-worker
npm install
npx wrangler login

# 1. Создать KV namespace и вставить id в wrangler.toml
npx wrangler kv namespace create COVERCRAFT_KV

# 2. Секреты (ключ и мастер-пароль никогда не попадают в git)
npx wrangler secret put OPENAI_API_KEY
npx wrangler secret put ADMIN_PASSWORD

# 3. Деплой
npx wrangler deploy
```

Для Gemini:

```bash
npx wrangler secret put GEMINI_API_KEY
```

и поменяйте в `wrangler.toml`:

```toml
[vars]
AI_PROVIDER = "gemini"
```

Переменную `OPENAI_MODEL` / `GEMINI_MODEL` можно переопределить там же.

### OpenAI-совместимый прокси

Если ключ выдан не OpenAI, а совместимым шлюзом (OpenRouter, корпоративный proxy и т. п.),
задайте базу и модель в `wrangler.toml`:

```toml
[vars]
AI_PROVIDER = "openai"
OPENAI_BASE_URL = "https://example.com/v1"
OPENAI_MODEL = "your-model-name"
```

Worker обращается к `POST {OPENAI_BASE_URL}/chat/completions` с `Authorization: Bearer ...`.
Если шлюз не поддерживает `response_format: json_object`, Worker автоматически повторит
запрос без этого поля. Ключ всё равно хранится только в секрете:

## Локальная разработка

```bash
cp .dev.vars.example .dev.vars
# заполните ключ и пароль
npm run dev
```

Worker поднимется на `http://127.0.0.1:8787`. В браузере на вкладке «ИИ-сборка» →
«Настроить API» укажите:

```
http://127.0.0.1:8787/api/ai
```

Для CORS добавьте в `.dev.vars`:

```
ALLOWED_ORIGIN=http://localhost:5173
```

## Подключение фронтенда

1. Задеплойте Worker и получите URL вида
   `https://covercraft-ai.<account>.workers.dev`.
2. На сайте откройте «ИИ-сборка» → «Настроить API» и вставьте
   `https://covercraft-ai.<account>.workers.dev/api/ai`.
   Адрес сохраняется в `localStorage` браузера.
3. Либо задайте `VITE_AI_ENDPOINT` при сборке лендинга, чтобы адрес был по умолчанию:

```bash
cd landing
VITE_AI_ENDPOINT=https://covercraft-ai.example.workers.dev/api/ai npm run build
```

4. Откройте `#admin` (ссылка «Админ» в подвале), введите `ADMIN_PASSWORD` и создайте первый
   инвайт-код. Код показывается один раз — скопируйте его.

## Переменные

| Переменная | Где | Назначение |
| --- | --- | --- |
| `COVERCRAFT_KV` | binding | Хранилище кодов и rate limit |
| `OPENAI_API_KEY` | secret | ключ OpenAI |
| `GEMINI_API_KEY` | secret | ключ Gemini |
| `ADMIN_PASSWORD` | secret | мастер-пароль админки |
| `ALLOWED_ORIGIN` | var/secret | CORS, можно несколько через запятую |
| `AI_PROVIDER` | var | `openai` или `gemini` |
| `OPENAI_MODEL` | var | по умолчанию `gpt-4o-mini` |
| `GEMINI_MODEL` | var | по умолчанию `gemini-2.0-flash` |
| `OPENAI_BASE_URL` | var | для совместимых прокси, по умолчанию OpenAI |

## Vercel вместо Cloudflare

Логика намеренно вынесена в чистые функции (`handleAi`, `handleAdmin`, `parseModelJson`).
Для Vercel её можно перенести в `api/ai.js` и `api/admin/[...path].js`, заменив KV на
Upstash Redis REST или Vercel KV. Важно сохранить те же правила: ключ только в env,
хранение хеша кода, проверка лимита до вызова LLM и инкремент только после успеха.
