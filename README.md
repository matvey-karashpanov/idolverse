# IDOLVERSE

IDOLVERSE — веб-приложение-каталог K-pop, C-pop и J-pop исполнителей и музыкальных групп с API и PostgreSQL.

- **Репозиторий:** https://github.com/matvey-karashpanov/idolverse-mvp
- **Развертывание:** Render Blueprint, описанный в `render.yaml`.

## Возможности

- Каталоги артистов и групп с поиском и фильтрами.
- Профили артистов и музыкальных групп.
- Новости и связанные материалы.
- Форма обратной связи.
- Административная панель для управления контентом и обращениями.
- Регистрация с подтверждением email, вход по паролю и через Google.

## Технологии

React 18, TypeScript, Vite, Redux Toolkit, React Router, CSS, Vitest и React Testing Library.

## Запуск проекта для разработки

### 1. Установите необходимые инструменты

Перед началом работы установите:

- **Git** — для клонирования репозитория;
- **Node.js** (рекомендуется актуальная LTS-версия);
- **npm** — устанавливается вместе с Node.js.

Проверьте, что инструменты доступны в терминале:

```bash
git --version
node --version
npm --version
```

### 2. Склонируйте репозиторий

```bash
git clone https://github.com/matvey-karashpanov/idolverse-mvp.git
cd idolverse-mvp
```

Если проект уже скачан архивом, распакуйте его и откройте терминал в папке, где находится `package.json`.

### 3. Установите зависимости

```bash
npm ci
```

Команда устанавливает зависимости по `package-lock.json`. При обычной установке для разработки не нужно вручную устанавливать React, Vite или другие пакеты.

### 4. Запустите локальный сервер

Чтобы каталог артистов загружался из локальной базы, откройте два терминала в папке проекта. В первом запустите API:

```bash
npm run api:dev
```

Во втором запустите интерфейс:

```bash
npm run dev
```

После запуска Vite выведет локальный адрес, обычно:

```text
http://localhost:5173/
```

Откройте этот адрес в браузере. Пока команда `npm run dev` выполняется, изменения в исходном коде будут автоматически отображаться в приложении.

Чтобы остановить сервер, нажмите `Ctrl + C` в терминале.

## Проверка перед отправкой изменений

Запустите тесты:

```bash
npm test
```

Соберите production-версию:

```bash
npm run build
```

Для локального просмотра уже собранной версии:

```bash
npm run preview
```

Vite выведет адрес preview-сервера в терминале.

## Локальная PostgreSQL

Установите и запустите Docker Desktop. В PowerShell из папки проекта создайте локальную базу:

```powershell
docker run --name idolverse-db -e POSTGRES_USER=idolverse -e POSTGRES_PASSWORD=local_dev_password -e POSTGRES_DB=idolverse -p 5434:5432 -v idolverse-db-data:/var/lib/postgresql -d postgres:18
Copy-Item server/.env.example server/.env.local
npm run db:migrate
npm run db:seed
```

Если контейнер уже создан и остановлен, запустите его командой `docker start idolverse-db`. Демонстрационные данные можно безопасно добавлять повторно командой `npm run db:seed`; существующие записи она не удаляет.

Для входа администратора укажите `ADMIN_EMAIL` в `server/.env.local`, затем создайте хеш пароля командой `node server/hash-password.js` и поместите его в `ADMIN_PASSWORD_HASH`. Сам пароль в конфигурацию и Git не записывайте.

## Регистрация пользователей

Обычная регистрация создаёт аккаунт, но вход становится доступен только после подтверждения ссылки из письма. Пароль должен содержать не менее 12 символов. При локальном запуске без почтового сервиса ссылка для подтверждения выводится в терминале API.

Для настоящих писем настройте в Resend API-ключ и подтверждённый адрес отправителя:

```env
RESEND_API_KEY=re_...
AUTH_EMAIL_FROM=IDOLVERSE <no-reply@your-domain.com>
APP_URL=http://localhost:5173
```

Чтобы включить вход Google, создайте OAuth-клиент типа Web application в Google Cloud Console и добавьте адрес возврата в список разрешённых redirect URI. Для локального запуска:

```env
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=http://localhost:5173/api/auth/google/callback
```

В Render задайте `APP_URL` равным адресу веб-сервиса, а `GOOGLE_REDIRECT_URI` — `https://<адрес-сервиса>/api/auth/google/callback`; тот же адрес возврата добавьте в настройках OAuth-клиента Google. Добавьте `RESEND_API_KEY` и `AUTH_EMAIL_FROM` с рабочим отправителем. Эти значения хранятся в настройках окружения, секреты не добавляйте в репозиторий. При старте Render применяет миграции автоматически.


## Структура проекта

```text
src/
  app/          # настройка Redux store и типизированные хуки
  components/   # переиспользуемые компоненты
  data/         # исходные демонстрационные данные
  domain/       # логика каталога и работа с данными
  features/     # Redux-слайсы и связанная функциональность
  pages/        # страницы приложения
  utils/        # вспомогательные функции
public/         # статические файлы
```

## База данных и API

Схема PostgreSQL, миграции и начальные записи находятся в `database/` и `server/`. Каталоги артистов и групп, новости, компании, альбомы, обращения, избранное и уведомления обслуживаются API и хранятся в PostgreSQL. При локальной разработке API и Vite запускаются отдельно.

## Развертывание на Render

Frontend и API работают в одном веб-сервисе Render и используют PostgreSQL. Чтобы создать окружение, подключи репозиторий в Render через Blueprint и выбери `render.yaml`. Перед первым запуском задай `ADMIN_EMAIL` и `ADMIN_PASSWORD_HASH` в переменных окружения. При старте сервис применяет новые миграции, добавляет начальные записи и запускает приложение.

Для локального API используется `server/.env.local`. Этот файл хранит настройки подключения и не должен добавляться в Git.

Для рейтинга групп по публичной статистике YouTube добавьте API key YouTube Data API v3 в `server/.env.local` как `YOUTUBE_API_KEY=...`. Добавляйте ссылки официальных каналов групп в формате `https://www.youtube.com/@handle` или `https://www.youtube.com/channel/UC...` в админ-панели. Сервер обновляет статистику не чаще одного раза в сутки и сортирует группы по числу подписчиков (при равенстве — по просмотрам канала). Ключ не добавляйте во frontend-код или репозиторий.

Рейтинг айдолов IDOLVERSE основан на избранном зарегистрированных пользователей: один аккаунт может добавить конкретного айдола в избранное один раз, и это считается одним голосом. На главной показываются до десяти айдолов с наибольшим числом голосов; повторные голоса не учитываются.

`render.yaml` сейчас задаёт бесплатные планы для веб-сервиса и базы. Условия хранения данных, сна и резервного копирования зависят от выбранного плана Render; перед использованием с важными данными проверь актуальные ограничения в панели Render и настрой резервное копирование.

## Финальные ссылки

- Репозиторий: https://github.com/matvey-karashpanov/idolverse-mvp
- Приложение и API разворачиваются одним сервисом Render из `render.yaml`; после создания Blueprint укажите выданный URL здесь. Проверка API: `<URL>/api/health`.
- Публичный лендинг этапа 2 и презентация этапа 1: добавьте реальные ссылки на сданные результаты. Их адреса не хранятся в репозитории и не могут быть восстановлены из исходников.

## API: основные маршруты

Все ответы — JSON. Ошибка возвращается объектом `{ "error": "..." }`. Административные маршруты требуют сессию администратора, пользовательские — сессию пользователя.

| Метод | Маршрут | Назначение | Ответы |
|---|---|---|---|
| GET | `/api/health` | Проверка API и PostgreSQL | 200, 503 |
| GET | `/api/idols`, `/api/groups`, `/api/agencies`, `/api/albums`, `/api/news` | Чтение каталогов | 200, 503 |
| POST | `/api/submissions` | Создать обращение: `email`, `target`, `message`, необязательное `name` | 201, 400 |
| GET | `/api/admin/submissions` | Список обращений | 200, 401 |
| PATCH / DELETE | `/api/admin/submissions/:id` | Обновить статус/ответ или удалить обращение | 200, 401, 404 |
| POST / PUT / DELETE | `/api/admin/{idols,groups,news,agencies,albums}/:id` | Создать или обновить запись с указанным ID, либо архивировать её | 200, 400, 401, 404 |
| GET / POST | `/api/favorites` | Получить избранное или добавить `{ "type": "idol", "id": "..." }` | 200, 401, 404 |
| DELETE | `/api/favorites/:type/:id` | Удалить из избранного | 200, 401 |
| GET | `/api/rankings/youtube`, `/api/rankings/idols` | Рейтинги групп и артистов | 200, 503 |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | Регистрация и вход | 200, 201, 400, 401, 403 |

Пример проверки сервера:

```bash
curl http://localhost:3001/api/health
# {"status":"ok","database":"connected"}
```

Шаблон переменных окружения: `server/.env.example`. Используются `DATABASE_URL`, `PORT`, `CORS_ORIGIN`, `APP_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`; `RESEND_API_KEY`, `AUTH_EMAIL_FROM`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` и `YOUTUBE_API_KEY` включают дополнительные интеграции. Секреты задаются в окружении хостинга и не коммитятся.

## Дополнительные проверки

```bash
npm test                 # unit и компонентные тесты
npm run test:api          # API CRUD, валидация и 404 на отдельной тестовой БД
npm run test:e2e          # Playwright: отправка обращения через UI и проверка через API
npm run storybook         # интерактивные истории переиспользуемых компонентов
npm run storybook:build   # production-сборка Storybook
npm run test:visual       # сравнение скриншотов уже собранного Storybook через Playwright
```

### Подготовка тестовой базы

API- и E2E-тесты используют отдельную PostgreSQL-базу. Для локального запуска создайте её в отдельном контейнере:

```bash
docker run --name idolverse-test-db -e POSTGRES_USER=idolverse -e POSTGRES_PASSWORD=local_test_password -e POSTGRES_DB=idolverse_test -p 5435:5432 -v idolverse-test-db-data:/var/lib/postgresql -d postgres:18
```

Скопируйте `server/.env.example` в `server/.env.local`, задайте `TEST_DATABASE_URL=postgresql://idolverse:local_test_password@127.0.0.1:5435/idolverse_test`, `TEST_ADMIN_EMAIL`, `TEST_ADMIN_PASSWORD` и соответствующий `TEST_ADMIN_PASSWORD_HASH`. Хеш тестового пароля создаётся командой `npm run admin:hash`; используйте отдельный пароль, не пароль от production.

`npm run test:api` и `npm run test:e2e` применяют миграции к тестовой базе и отказываются запускаться, если имя базы не содержит `test`. Сквозной тест сохраняет обращение через форму, находит его через защищённый API, затем удаляет тестовую запись. Для визуальных тестов установите Chromium один раз командой `npx playwright install chromium`.
