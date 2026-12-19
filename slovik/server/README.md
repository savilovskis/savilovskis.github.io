# Словик: серверная функция (Yandex Cloud Functions)

Вход и регистрация учеников, отдельный прогресс у каждого, запросы к ИИ через один ключ с дневными лимитами, панель учителя.

## Что создать в Yandex Cloud

1. **Сервисный аккаунт** `slovik-fn` с ролью `ydb.editor` (и `lockbox.payloadViewer`, если ключи будут в Lockbox).
2. **База YDB** в режиме Serverless, имя `slovik`. Во вкладке «Навигация» → «Новый SQL-запрос» выполнить:
   ```sql
   CREATE TABLE kv (k Utf8, v Utf8, PRIMARY KEY (k));
   ```
   Скопировать «Эндпоинт» базы: `grpcs://ydb.serverless.yandexcloud.net:2135/?database=/ru-central1/...`
3. **Функция** `slovik-api`: среда Node.js 22, способ «ZIP-архив» (slovik-server.zip), точка входа `index.handler`, таймаут 30 с, память 256 МБ, сервисный аккаунт `slovik-fn`. Сделать функцию публичной.

## Переменные окружения функции

| Имя | Что положить |
|---|---|
| `YDB_CONNECTION` | эндпоинт базы из шага 2 |
| `ALLOWED_ORIGIN` | `https://savilovskis.github.io` |
| `ADMIN_EMAIL` | почта учителя (он видит учеников и сбрасывает пароли) |
| `INVITE_CODE` | код класса, который учитель даёт ученикам |
| `TOKEN_SECRET` | случайная строка от 32 символов (`openssl rand -hex 32`) |
| `DEEPSEEK_KEY` | ключ aizona для DeepSeek |
| `CLAUDE_KEY` | ключ aizona для Claude Sonnet |

Ключи и `TOKEN_SECRET` лучше подставить из Lockbox (раздел «Секреты Lockbox» в настройках версии функции): там они хранятся в зашифрованном виде.
Необязательные: `LIMIT_FAST` (по умолчанию 200 запросов к DeepSeek в день на ученика), `LIMIT_GRADE` (6 проверок Sonnet в день), `MODEL_FAST`, `MODEL_GRADE`.

## Подключить к сайту

Адрес функции (`https://functions.yandexcloud.net/...`) вписать в `slovik/config.js`:
```js
window.SLOVIK_API = "https://functions.yandexcloud.net/...";
```

## Проверка локально

```
npm install && node test.js
```
