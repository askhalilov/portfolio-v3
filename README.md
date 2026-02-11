# Askar Portfolio (шаблон)

Это промежуточная версия сайта‑визитки/портфолио.
Цель: удобно выложить 100+ скринов работ, разбить по категориям, добавить описание и смотреть в модальном окне.

## Как запустить
Самый простой способ — открыть `index.html` двойным кликом.
Если браузер блокирует загрузку JSON (на некоторых системах бывает), запусти через локальный сервер:

### Вариант 1: VS Code Live Server
- Установи расширение Live Server
- ПКМ по `index.html` → "Open with Live Server"

### Вариант 2: Python (если установлен)
```bash
cd askar-portfolio
python -m http.server 5173
```
Открой `http://localhost:5173`

## Как добавить 100+ работ
1) Клади изображения в `/assets/projects/`
   Рекомендация по именованию:
   - `ads-023-1.png`, `ads-023-2.png` …
   - `custom-014-1.webp` …

2) Добавь/обнови запись в `/data/projects.json`
   Поля:
   - `id` (уникальный)
   - `category`: `ads | custom | crm | pet`
   - `title`, `client`, `year`, `description`
   - `stack` (массив)
   - `tags` (массив)
   - `images` (массив путей)

## Контакты вшиты
- GitHub: https://github.com/askhalilov
- Email: luntickov89@gmail.com
- Telegram: https://t.me/Shiiisui
- Phone/WhatsApp: +79174476510
