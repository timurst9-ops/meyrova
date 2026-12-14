# MEYROVA — правила разработки

MEYROVA — премиальное приложение для управления личной жизнью (задачи, календарь, финансы, цели, AI-ассистент).
Сейчас это **публичный интерактивный демо-прототип** (Phase 1–2): вымышленные демо-данные в localStorage (у каждого браузера своя копия), без backend и регистрации.

@AGENTS.md

## Рабочее окружение
- Корень проекта: `C:\Users\Timur\Documents\GitHub\meyrova`
- Git: ветка `main`, remote `origin` → `github.com/timurst9-ops/meyrova`
- Node.js 26, npm 11

## Общие правила
1. **Не удалять существующие файлы** без явного разрешения владельца проекта.
2. Все изменения остаются в локальном Git-репозитории. **Push в GitHub — только по явной просьбе.**
3. Коммиты — только по запросу. Перед коммитом показывать, что меняется.
4. Работать итеративно: один раздел / модуль за раз.
5. Новые зависимости и смену архитектуры — согласовывать заранее.
6. Никаких секретов (ключи, токены, `.env`) в репозитории.
7. Без реальной авторизации, банковских интеграций, платежей и внешних AI API. Банки и персона в демо — вымышленные; никогда не запрашивать реальные данные карт, логины и пароли.
8. Деплой (Vercel) — только по явной просьбе владельца.

## Стек
- Next.js 16 (App Router, Turbopack, Cache Components), React 19, TypeScript (strict)
- Tailwind CSS v4 + shadcn/ui (Radix, стиль `radix-nova`) — компоненты в `src/components/ui`
- lucide-react, framer-motion, recharts, date-fns, next-themes, sonner

## Структура
```
src/
  app/            # маршруты (тонкие): layout, (app)/<раздел>/page.tsx, globals.css (токены тем)
  views/          # страницы-представления: dashboard-view, tasks-view, finance-view …
  components/
    ui/           # shadcn/ui (генерируются CLI, правим точечно)
    layout/       # оболочка: сайдбар, топбар, меню профиля/темы/языка/уведомлений
    dashboard/    # виджеты главной
    tasks/ finance/ events/ assistant/   # доменные компоненты и диалоги
    common/       # WidgetCard, EmptyState, PageHeader, ChartBox …
    providers/    # AppProviders, DialogsProvider (глобальные диалоги создания)
  hooks/          # useAppData, useNow, useElementSize
  lib/            # app-store (действия), persistent-store, selectors, format, dates, assistant
  i18n/           # словари ru/en/uz, переводчик, хранилище языка
  data/           # генератор демо-данных (UZS)
  types/          # доменные типы
archive/          # старый Vite-каркас (не участвует в сборке)
```

## Ключевые соглашения
- **Данные:** единое хранилище `lib/app-store.ts` поверх `useSyncExternalStore`. На сервере snapshot = `null` → показываем скелетоны; так нет hydration mismatch.
- **Время:** `new Date()` в рендере — только через `useNow()` (на сервере `null`). Это требование Cache Components.
- **Переводы:** все строки интерфейса — через `t("ключ")`. Источник формы словаря — `i18n/dictionaries/ru.ts`; en/uz обязаны совпадать по ключам (проверяет TypeScript).
- **Цвета:** только токены темы (`bg-card`, `text-muted-foreground`, `var(--chart-1)` …), заданные в `globals.css` для light/dark.
- **Деньги:** `formatMoney(amount, locale, { currency })` из `lib/format.ts`. Все финансовые расчёты (балансы, переводы, бюджеты, аналитика, валидация) — только в `lib/finance.ts`; компоненты сами не суммируют.
- **Финансы:** баланс счёта вычисляется (opening balance ± операции). Перевод — одна запись `type: "transfer"` (`accountId` → `toAccountId`), не входит в доходы/расходы. Отчёты в UZS по демо-курсам `DEMO_RATES_TO_UZS`.
- **Схема данных:** при изменении формы `AppData` поднять `DATA_VERSION` и добавить миграцию в `migrateData()` (`lib/app-store.ts`) — данные пользователя не сбрасываем.
- **Кнопки:** у каждой видимой кнопки — реальное действие и доступное имя (`aria-label`, если нет текста).
- Графики Recharts оборачиваем в `ChartBox` (задаёт размер, не рендерит при нулевой ширине).

## Команды
- `npm run dev` — dev-сервер на http://localhost:3000
- `npm run build` — production-сборка (включает проверку типов)
- `npm run lint` — ESLint
- `npx shadcn@latest add <component>` — добавить компонент shadcn/ui
