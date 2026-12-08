# IDOLVERSE

IDOLVERSE — одностраничное веб-приложение-каталог K-pop, C-pop и J-pop исполнителей и музыкальных групп.

- **Демо:** https://matvey-karashpanov.github.io/idolverse-mvp/
- **Репозиторий:** https://github.com/matvey-karashpanov/idolverse-mvp

## Возможности

- Каталоги артистов и групп с поиском и фильтрами.
- Профили артистов и музыкальных групп.
- Новости и связанные материалы.
- Форма обратной связи.
- Административная панель для управления контентом и обращениями.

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
Get-Content database/migrations/001_initial_schema.sql -Raw | docker exec -i idolverse-db psql -U idolverse -d idolverse
Get-Content database/migrations/002_news_display_date.sql -Raw | docker exec -i idolverse-db psql -U idolverse -d idolverse
Get-Content database/migrations/003_idol_catalog_photo.sql -Raw | docker exec -i idolverse-db psql -U idolverse -d idolverse
Get-Content database/migrations/004_admin_image_crops.sql -Raw | docker exec -i idolverse-db psql -U idolverse -d idolverse
Get-Content database/migrations/005_agency_archiving.sql -Raw | docker exec -i idolverse-db psql -U idolverse -d idolverse
Get-Content database/migrations/006_submission_target_label.sql -Raw | docker exec -i idolverse-db psql -U idolverse -d idolverse
Get-Content database/migrations/007_official_social_links.sql -Raw | docker exec -i idolverse-db psql -U idolverse -d idolverse
Get-Content database/migrations/008_group_content_fields.sql -Raw | docker exec -i idolverse-db psql -U idolverse -d idolverse
npm run db:seed
```

Если контейнер уже создан и остановлен, запустите его командой `docker start idolverse-db`. Демонстрационные данные можно безопасно добавлять повторно командой `npm run db:seed`; существующие записи она не удаляет.

Для входа администратора укажите `ADMIN_EMAIL` в `server/.env.local`, затем создайте хеш пароля командой `node server/hash-password.js` и поместите его в `ADMIN_PASSWORD_HASH`. Сам пароль в конфигурацию и Git не записывайте.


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

## Данные и ограничения MVP

Локальная схема PostgreSQL и демонстрационный импорт находятся в `database/` и `server/seed.js`. Каталоги артистов и групп, новости, компании, альбомы, обращения, избранное и уведомления загружаются через локальный API и сохраняются в PostgreSQL. Для разработки одновременно должны работать API и Vite.

Локальная база доступна только на компьютере разработчика и не подключена к опубликованной версии на GitHub Pages. Для публичной версии потребуется развернуть API и PostgreSQL отдельно, затем настроить адрес API для frontend.

## Публикация

Проект публикуется на GitHub Pages с помощью GitHub Actions. После отправки изменений в основную ветку workflow устанавливает зависимости, запускает тесты, собирает приложение и выполняет публикацию.

Для локального API используется `server/.env.local`. Этот файл хранит настройки подключения и не должен добавляться в Git.
