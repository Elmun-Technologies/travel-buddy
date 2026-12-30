# Platformalar rejasi: sayt, web-ilova, Telegram Mini App va mobil ilova

> Sana: 2026-12-16 · Holat: tavsiya (egasi tanlaydi) · Texnik ilova oxirida.

## Qisqacha: nima tavsiya qilaman

**Bitta "miya" (server), bir nechta "yuz".** Hamma qoidalar (kim qaysi safarni ko'radi, kim qo'shila oladi,
bloklash, "faqat ayollar", telefon tasdig'i) serverdagi bitta joyda yashaydi. Sayt, web-ilova, Telegram
Mini App va keyinchalik mobil ilova — shu bitta miyaga ulangan turli ekranlar.

Tartib:

1. **Hozir (2–3 hafta):** web-ilova va Telegram Mini App'ni sayqallash — foydalanuvchilarning asosiy qismi
   Telegram orqali keladi, sinov (soft launch) ham shu yerda.
2. **Keyin (3–5 kun):** PWA — saytni telefonga "ilova kabi" o'rnatish (App Store'siz, pulsiz).
3. **Parallel, sekin-sekin (2–3 hafta):** API v1'ni to'ldirish — mobil ilova uchun "eshik". Poydevori shu
   PR'da qurildi.
4. **Signal bo'lganda (6–10 hafta):** Expo (React Native) bilan bitta kod — iOS va Android ilova.

Nega shu tartib: eng ko'p odam turgan joyni (Telegram) birinchi kuchaytiramiz, pulsiz va tez natija beradigan
qadamni (PWA) ikkinchi qilamiz, mobil ilovaga esa poydevor (API) tayyor bo'lgach va talab borligi
isbotlangach o'tamiz. Hozir alohida mobil ilova qilish — 2 baravar ko'p sinov, App Store qoidalari va server
xotirasiga qo'shimcha yuk; foydasi esa hali isbotlanmagan.

---

## 1. Har bir "yuz" nima uchun kerak

| Yuz                             | Kim uchun                                                   | Asosiy vazifasi                                                                     | Odam qanday topadi                              |
| ------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------- |
| **Ochiq sayt (SEO)**            | Hali ro'yxatdan o'tmagan, Google'dan kelgan                 | Ishonch va topilish: yo'nalishlar, viza, narxlar, ochiq safarlar, ulashilgan havola | Google, Instagram/Telegram'da ulashilgan havola |
| **Web-ilova** (kirgandan keyin) | Kompyuter yoki brauzerda ishlaydiganlar, agentliklar, admin | To'liq ish: profil, safar ochish, guruh xonasi, chat, agentlik paneli, admin        | Saytdan "Kirish"                                |
| **Telegram Mini App**           | O'zbekistondagi asosiy auditoriya                           | Xuddi web-ilova, lekin Telegram ichida, bir bosishda kirish                         | Bot, reklama havolasi `t.me/<bot>?startapp=...` |
| **Mobil ilova** (iOS/Android)   | Qaytib keladigan faol sayohatchilar, xalqaro bozor          | Push-bildirishnoma, tezroq ochilish, App Store/Play'da ko'rinish                    | App Store, Google Play                          |

Muhim: web-ilova va Mini App — **bitta kod**, alohida dizayn emas. Bitta tuzatish ikkalasiga ham ishlaydi.

## 2. Hozir repoda nima bor (aniq ro'yxat)

### 2.1 Ochiq sayt (SEO)

- Bosh sahifa (landing) va waitlist — `/uz`, `/ru`, `/en`.
- Ochiq safarlar lentasi `/trips` (kirmasdan ko'rish mumkin) va safar sahifasi `/trips/<id>` (OG rasm bilan).
- Yo'nalish sahifasi `/destinations/<davlat>`, viza ro'yxati `/visa`, haqiqiy narxlar `/price/<davlat>`.
- Ulashish havolasi `/t/<kod>` (Telegram/Instagram'da chiroyli ko'rinish), safar hikoyasi `/s/<kod>` (hamma rozi bo'lsa).
- Hujjatlar: `/terms`, `/privacy`, `/safety`, `/support`.
- `sitemap.xml`, `robots.txt` (faqat production'da ochiq), canonical va hreflang.
- Parallel ish: SEO sahifalar va brend/ikonkalar alohida PR'larda (#32, #33).

### 2.2 Web-ilova (kirgandan keyin)

- Kirish: Telegram (Login Widget), Google. Onboarding 4 qadam (`/onboarding`, `/welcome`).
- Bosh sahifa `/home` (mos safarlar, yig'ilayotgan guruhlar), profil `/me`, `/profile/edit`, ID tasdiqlash `/profile/verify`, bloklanganlar `/me/blocked`.
- Safar ochish 3 qadamda `/trips/new`, tahrirlash, yopish; "sherik izlayapman" `/intents/new`.
- Guruhga so'rov → tashkilotchi qabul/rad qiladi → guruh xonasi `/trips/<id>/room` (chat, e'lon, so'rovnoma, reja, ro'yxat, xarajat).
- 1:1 chat `/chats/<id>`, xonalar ro'yxati `/rooms`, shikoyat va bloklash hamma joyda.
- Safardan keyin: baho `/trips/<id>/reviews`, albom `/trips/<id>/album`, SOS `/trips/<id>/sos`, yaqinlar sahifasi `/f/<token>`.
- Klublar `/clubs`, taassurotlar `/memories`.
- Agentlik paneli `/agency` (ro'yxatdan o'tish, tur yaratish, arizalar, bron), admin panel `/admin` (foydalanuvchilar, safarlar, agentliklar, ID, shikoyatlar, viza va narxlar, audit).

### 2.3 Telegram Mini App va bot

- Kirish nuqtasi `/tg`: Telegram imzosi (`initData`) serverda tekshiriladi, parol yo'q.
- Reklama manbasi (`startapp=src_<nom>`) va ulashilgan safar (`startapp=trip_<kod>`) — darrov o'sha safar ochiladi.
- Telegram'ning o'z tugmalari (asosiy tugma, "orqaga").
- Bot: `/start`, telefonni bepul tasdiqlash ("Raqamni ulashish"), til tanlash, bildirishnomalar (yangi so'rov,
  qabul, xabar, eslatmalar), Telegram guruhini safarga ulash (`/link KOD`).

### 2.4 Mobil ilova

- Ilovaning o'zi hali yo'q.
- **Shu PR bilan:** mobil ilova uchun API v1 poydevori — Telegram orqali kirib token olish, "men", lenta,
  safar, qo'shilish so'rovi, yo'nalish. Hujjati: `docs/api/openapi.yaml`.

## 3. Maqsadli arxitektura

```
                    ┌──────────── bitta server (Next.js "web" + "worker") ────────────┐
 Ochiq sayt ───────▶│  sahifalar (server)  ─┐                                          │
 Web-ilova  ───────▶│  sahifalar + amallar ─┼──▶  SERVISLAR (qoidalar shu yerda) ──▶ PostgreSQL
 Mini App   ───────▶│  (xuddi shu sahifalar)┘          ▲                                │
 Mobil ilova ──────▶│  /api/v1 (JSON, token) ──────────┘                                │
 Bot / fon ishlari ▶│  worker (grammY, pg-boss) ───────┘                                │
                    └───────────────────────────────────────────────────────────────────┘
```

- **Bitta backend.** Alohida "mobil server" yo'q. Mobil ilova shu serverning `/api/v1` eshigidan kiradi.
- **Qoidalar faqat servislarda.** Sayt va Mini App servislarni to'g'ridan-to'g'ri chaqiradi (tez, oddiy).
  API v1 ham o'sha servislarni chaqiradi. Shu PR'da ikkita qoida sahifadan servisga ko'chirildi (lentaning
  "profilingizga mos" filtri va "nega qo'shila olmaysiz" tekshiruvi) — endi sayt va API bir xil javob beradi.
- **Kirish:** sayt va Mini App — cookie (brauzer o'zi saqlaydi). Mobil ilova — token (telefonning xavfsiz
  xotirasida). Ikkalasi ham faqat Telegram (yoki Google) orqali tasdiqlangan odamga beriladi. Parol yo'q.
- **Bildirishnoma:** hozir Telegram bot (bepul, hamma Telegram'da). Mobil ilova chiqqach — Expo push (Apple
  va Google push xizmatlari orqali, bepul), bot bilan yonma-yon.
- **Turlar (types) umumiy paketda:** mobil ilova chiqqanda `packages/contracts` — API javoblarining
  ta'riflari bitta joyda, sayt va ilova bir xil "lug'at" ishlatadi.

## 4. Tavsiya etilgan tartib (sabablari va taxminiy hajm)

Hajm — ish kunlarida (bitta AI-dasturchi + egasining ko'rib chiqishi), taxminiy.

| #   | Nima                                | Hajm      | Nega shu o'rinda                                                                                                                                                          |
| --- | ----------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Web-ilova + Mini App sayqali        | 10–15 kun | Odamlar shu yerda. Sinovchilar topgan muammolar, tezlik, onboarding'ni qisqartirish — KPI'ga eng tez ta'sir qiladi                                                        |
| 2   | PWA (telefonga o'rnatiladigan sayt) | 3–5 kun   | Pulsiz, App Store'siz. Ikonka (PR #33) tayyor bo'lsa — manifest, oflayn sahifa, "Bosh ekranga qo'shish"                                                                   |
| 3   | API v1'ni to'ldirish                | 10–15 kun | Mobil ilovaga zarur eshik. Poydevor tayyor; qolgani: profil, onboarding, safar ochish, chatlar, bildirishnomalar, ariza, shikoyat/blok, rasm yuklash, akkauntni o'chirish |
| 4   | Expo (React Native) ilova — MVP     | 30–50 kun | Bitta kod → iOS + Android. Faqat signal bo'lganda (pastga qarang)                                                                                                         |

**4-qadamni boshlash signali** (kamida bittasi): oyiga 1 000+ faol foydalanuvchi va qaytib kelish yaxshi;
Telegram cheklovlari o'sishga xalaqit bera boshlasa (masalan, xalqaro bozor); mobil ilova uchun alohida byudjet.

## 5. Hozir nima qilmaymiz va nega

- **Alohida mobil backend yoki mikroservislar** — server umumiy (8 GB, 20+ loyiha), `web` ≤ 768 MB. Yangi
  jarayon = yangi xotira. API v1 mavjud `web` ichida ishlaydi, qo'shimcha xotira olmaydi.
- **Hozir native ilova** — jamoa kichik; ikki do'kon (App Store, Play) tekshiruvi, ikki baravar sinov, har
  yangilanish do'kon orqali. Talab isbotlanmagan.
- **Swift + Kotlin (ikki alohida ilova)** — ikki baravar ish. Expo bitta kod bilan yetarli.
- **GraphQL, WebSocket server, Redis, Supabase** — og'ir va keraksiz; hozirgi SSE + Postgres yetadi.
- **Hamkorlar uchun ochiq API (agentliklar)** — v1 barqaror bo'lgach, har hamkorga alohida kalit bilan.
- **O'z push serverimiz** — Expo/FCM bepul va tayyor.

## 6. Xavflar

| Xavf                                                                                                                                                                                                                         | Nima qilamiz                                                                                                                           |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Telegram'ga qaramlik (bloklash, Login Widget muammosi)                                                                                                                                                                       | Google bilan kirish bor; SMS adapter tayyor; mobil ilovada Telegram'dan tashqari kirish usuli kerak bo'ladi                            |
| **App Store qoidalari**: Google kabi tashqi kirish bo'lsa, Apple "Sign in with Apple" (yoki unga teng maxfiy usul) talab qiladi; akkauntni ilova ichida o'chirish majburiy; foydalanuvchi kontenti uchun shikoyat/blok shart | Shikoyat/blok va o'chirish bor (web'da) — API'ga qo'shiladi; "Sign in with Apple" 4-qadam rejasiga kiritiladi                          |
| Ikki mijoz qoidalarda ajralib ketishi                                                                                                                                                                                        | Qoidalar faqat servislarda, har endpoint uchun testlar (shu PR'da)                                                                     |
| Server xotirasi                                                                                                                                                                                                              | API alohida jarayon emas; IP va token bo'yicha limit; yuklama sinovida kuzatiladi                                                      |
| Token o'g'irlanishi                                                                                                                                                                                                          | 30 kunlik muddat, bazada faqat xesh, "chiqish" darrov o'chiradi, admin bloklasa hamma qurilmadan chiqadi, API orqali admin huquqi yo'q |
| Pul: Apple $99/yil, Google $25 bir marta                                                                                                                                                                                     | Faqat 4-qadamda, egasining ruxsati bilan                                                                                               |
| Parallel PR'lar bilan migratsiya to'qnashuvi                                                                                                                                                                                 | Raqam to'qnashsa, birlashtirishda qayta raqamlanadi                                                                                    |

## 7. Qaror jadvali (egasi tanlaydi)

5 — eng yuqori. "Murakkablik" va "Xavf"da kichik raqam yaxshi.

| Variant                               | Ta'sir | Murakkablik | ROI (foyda/xarajat) | Xavf | Izoh                                                              |
| ------------------------------------- | :----: | :---------: | :-----------------: | :--: | ----------------------------------------------------------------- |
| A. Web-ilova + Mini App sayqali       |   5    |      2      |          5          |  1   | Odamlar shu yerda; tez natija                                     |
| B. PWA                                |   3    |      1      |          4          |  1   | Pulsiz; iOS'da push cheklangan                                    |
| C. API v1'ni to'ldirish               |   3    |      3      |          3          |  2   | O'zi foyda bermaydi, lekin D uchun shart                          |
| D. Expo (React Native) ilova          |   4    |      4      |          3          |  3   | C'dan keyin; do'kon qoidalari va narxi bor                        |
| E. Swift + Kotlin (ikki native ilova) |   4    |      5      |          1          |  4   | Tavsiya qilinmaydi                                                |
| F. Flutter                            |   4    |      4      |          2          |  3   | TypeScript turlarini qayta ishlatib bo'lmaydi; tavsiya qilinmaydi |

**Tavsiya: A → B → C (parallel, sekin) → D signal bo'lganda.** E va F — yo'q.

---

## Texnik ilova

### API v1 (shu PR)

| Endpoint                            | Kirish    | Nima qiladi                                                                  |
| ----------------------------------- | --------- | ---------------------------------------------------------------------------- |
| `POST /api/v1/auth/telegram`        | yo'q      | Mini App `initData` yoki Login Widget maydonlari → 30 kunlik bearer token    |
| `DELETE /api/v1/auth/token`         | token     | Shu qurilmadan chiqish (token darrov bekor)                                  |
| `GET /api/v1/me`                    | token     | Akkaunt belgilari va o'z profili                                             |
| `GET /api/v1/feed`                  | ixtiyoriy | Web lentasi filtrlari, keyset sahifalash (`cursor`, `limit` ≤ 50)            |
| `GET /api/v1/trips/:id`             | ixtiyoriy | Web bilan bir xil ko'rinish qoidalari; kirgan bo'lsa — a'zolik va rad sababi |
| `POST /api/v1/trips/:id/join`       | token     | `requestJoin` (telefon, ayollar, yosh, blok...) — web tugmasi bilan bir xil  |
| `GET /api/v1/destinations/:country` | ixtiyoriy | Viza, narxlar, yig'ilayotgan guruhlar                                        |

- **Tokenlar:** `sessions` jadvalida, `kind = 'api'` (cookie `kind = 'web'`); bir-birining o'rnida ishlamaydi.
  32 tasodifiy bayt, bazada SHA-256, 30 kun, `client` belgisi. Admin bloklasa yoki akkaunt o'chsa — darrov
  ishlamaydi. API orqali admin huquqi berilmaydi. Migratsiya `0016_api_tokens` (qaytarish:
  `docs/runbooks/rollback.md`).
- **Javob shakli:** `{ data }` yoki `{ error: { code, fields? } }`; kodlar web'dagi bilan bir xil
  (`women_only`, `phone_required`...), stack trace hech qachon chiqmaydi (xato Sentry'ga ketadi).
- **Limitlar (Postgres):** IP bo'yicha 300/daqiqa, token bo'yicha 120/daqiqa; kirish va qo'shilish limitlari web bilan umumiy.
- **CORS yopiq:** hech qanday `Access-Control-Allow-*` sarlavhasi yo'q; cookie o'qilmaydi → CSRF yo'q.
- **Versiya siyosati:** qo'shimchalar v1 ichida (mijoz noma'lum maydonlarni e'tiborsiz qoldiradi); buzuvchi
  o'zgarish → `/api/v2`, v1 kamida 6 oy yashaydi.
- **Yangi endpoint qo'shish:** (1) qoida servisda bo'lsin — sahifada bo'lsa, avval servisga ko'chiring;
  (2) `v1(...)`/`v1Authed(...)` o'ramidan foydalaning; (3) javobni `src/lib/api-v1-dto.ts` dagi aniq ro'yxat
  orqali bering (yangi ustun tasodifan chiqib ketmasin); (4) ruxsat qoidalari uchun DB-test; (5) `openapi.yaml`.

### Mobil ilovada Telegram orqali kirish (keyingi qadam, qurilmagan)

Native ilova ichida Telegram Login Widget yo'q. Reja: ilova tizim brauzerida (iOS
`ASWebAuthenticationSession`, Android Custom Tabs) saytimizdagi kirish sahifasini ochadi → Telegram imzosi
tekshiriladi → server bir martalik, 60 soniyalik kod beradi va ilovaga universal link / app link orqali
qaytaradi → ilova kodni (PKCE bilan) tokenga almashtiradi. Imzolangan Telegram ma'lumotini maxsus sxema
(`myapp://`) orqali uzatmaymiz — boshqa ilova uni ushlab qolishi mumkin. Shuningdek "Sign in with Apple".

### Push (keyinroq)

`push_tokens` jadvali (foydalanuvchi, qurilma, Expo token), worker'dagi mavjud bildirishnoma ishiga yangi
kanal; bildirishnoma sozlamalari o'sha. Bot o'z joyida qoladi.

### Umumiy turlar

Variant 1 (tavsiya): `pnpm` workspace, `packages/contracts` — Zod sxemalar va DTO turlari, sayt va Expo
ilova import qiladi. Variant 2: `openapi.yaml` dan turlarni generatsiya qilish (faqat dev-vosita).
