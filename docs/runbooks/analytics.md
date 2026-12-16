# Analitika (PostHog) — nima o'lchanadi va qanday ulanadi

Brauzerga hech qanday uchinchi tomon skripti qo'yilmaydi. Hodisalarni ilovaning o'zi (server) va worker PostHog Cloud (EU)'ga yuboradi. Odam bir tomonlama xesh bilan belgilanadi; ism, telefon va xabar matni yuborilmaydi. Kalit bo'lmasa, hech narsa yuborilmaydi va ilova odatdagidek ishlaydi.

## Ulash (ega)

1. posthog.com → **EU Cloud** akkaunt → loyiha → **Project API key** (`phc_...`) ni nusxalang.
2. Coolify: **web** va **worker** ga `POSTHOG_KEY=phc_...` qo'shing (production va staging uchun alohida loyiha/kalit yaxshi). `POSTHOG_HOST` kerak emas (standart `https://eu.i.posthog.com`).
3. Redeploy. 1–2 daqiqada PostHog → Activity → Live events'da `pageview` ko'rinadi.

## Hodisalar (funnel tartibida)

| Hodisa             | Qachon                                              | Xossalar                                           |
| ------------------ | --------------------------------------------------- | -------------------------------------------------- |
| `pageview`         | har bir sahifa ochilishi                            | `path`, `referrer`, `utm_*`, `signed_in`           |
| `bot_start`        | botga `/start src_<kanal>_<nom>`                    | `source`, `source_channel`                         |
| `signup`           | yangi akkaunt                                       | `locale`, `method`, `source`, `source_channel`     |
| `phone_verified`   | telefon botda tasdiqlandi                           |                                                    |
| `profile_saved`    | profil saqlandi                                     | `first` (birinchi marta = profil to'ldi), `source`, `source_channel` |
| `trip_created`     | safar ochildi                                       | `country`, `size`, `women_only`                    |
| `trip_edited`      | safar tahrirlandi                                   |                                                    |
| `join_requested`   | "Men ham boraman"                                   |                                                    |
| `join_approved`    | tashkilotchi qabul qildi (so'rovchi uchun yoziladi) |                                                    |
| `message_sent`     | guruh chatiga xabar                                 |                                                    |
| `review_submitted` | safardan keyin baho                                 | `rating`                                           |
| `share_clicked`    | ulashish tugmasi                                    | `channel`, `object`                                |
| `account_deleted`  | akkaunt o'chirildi                                  |                                                    |

KPI "Successful Travel Connections": PostHog → **Funnels**: `signup` → `profile_saved` → `join_requested` (yoki `trip_created`) → `join_approved` → `message_sent` → `review_submitted`.

## Reklama havolalari (manba aniqlash)

Manba kodi: `src_<kanal>_<nom>`. Kanal faqat `ig` (Instagram), `seo` (ochiq sahifalar), `web` (ilova ichidagi tugmalar), `tg` (Telegram guruh/kanal), `ref` (odamlar ulashgan havola). Nom — kichik lotin harflari, raqamlar va `_`, 40 belgigacha. Boshqa ko'rinishdagi kod (masalan eski `src_instagram`) hisobga olinmaydi.

- Mini App'ga to'g'ridan-to'g'ri: `https://t.me/<bot>?startapp=src_ig_0208a` (BotFather'da **Main Mini App** o'rnatilgan bo'lishi kerak).
- Botga: `https://t.me/<bot>?start=src_ig_0208a` → `bot_start`; bot tugmalari kodni ilovaga olib o'tadi.
- Sayt: `https://<domen>/uz?src=src_ig_bio` → 30 kunlik birinchi tegish cookie'si (`tb_src`); boshqa saytdan ochiq sahifaga kelgan odam `src_seo_<sahifa>` oladi. `utm_*` ham avvalgidek `pageview` xossalarida.
- Birinchi manba ro'yxatdan o'tishda akkauntga bir marta yoziladi (`users.first_source`). Admin → **Manbalar**: 7/30 kunda ro'yxatdan o'tish va profil to'ldirish manba bo'yicha.
