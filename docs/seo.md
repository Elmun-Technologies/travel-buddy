# SEO — sahifalar, kalit so'zlar va o'lchash

> Sana: 2026-12-16. Kim uchun: ega va marketing jamoasi. Texnik tafsilotlar — `docs/decisions.md`.

## 1. Nima qilindi (qisqacha)

- Yangi ochiq sahifalar (o'zbek, rus, ingliz tilida): **Qanday ishlaydi**, **Agentliklar uchun**, **Savol-javob**, **Qo'llanmalar** va 5 ta qo'llanma.
- Har bir ochiq sahifada: sarlavha va tavsif, `canonical` (asosiy manzil), boshqa tillardagi versiyalar (`hreflang`), Telegram/Instagram'da ulashganda chiqadigan rasm va matn (Open Graph).
- Qidiruv tizimlari uchun tuzilgan ma'lumot (JSON-LD — sahifa nima haqida ekanini Google'ga mashina tilida aytadigan kichik blok): bosh sahifada kompaniya va sayt, savol-javobda savollar, qo'llanmalarda maqola, yo'nalish/viza/narx sahifalarida "non ushoqlari" (Bosh sahifa → Gruziya → Narx), safar sahifasida safar ma'lumoti. Soxta reyting, sharh yoki raqam **yo'q**.
- `sitemap.xml` (sayt xaritasi) yangi sahifalarni, qo'llanmalarni, viza sahifasini va haqiqiy narx ma'lumoti bor davlatlarning narx sahifalarini o'z ichiga oladi. Staging hamon yopiq (`robots.txt` hammasini taqiqlaydi).
- Yo'nalish sahifalaridan 2 ta mos qo'llanmaga havola, bosh sahifa pastidan barcha ochiq sahifalarga havola.

## 2. Sahifa ↔ kalit so'z xaritasi

> **Diqqat: hammasi gipoteza.** Bizda qidiruv hajmi bo'yicha ma'lumot yo'q (Google Keyword Planner yoki Yandex Wordstat hali ko'rilmagan). Search Console va Webmaster 4–8 hafta ma'lumot yig'gach, haqiqiy so'rovlarga qarab sarlavhalarni o'zgartiramiz.

| Sahifa | O'zbekcha gipotezalar | Ruscha gipotezalar | Maqsad |
|---|---|---|---|
| `/uz` (bosh sahifa) | sayohatga sherik, sayohat hamrohi, sherik bilan sayohat | попутчик в путешествие, попутчик ташкент | Brend + asosiy kategoriya |
| `/how-it-works` | sayohatga sherik qanday topiladi, guruhli sayohat | как найти попутчика, групповые поездки из ташкента | Ishonch, tushuntirish |
| `/faq` | sayohat sherigi xavfsizmi, faqat ayollar guruhi | безопасно ли путешествовать с попутчиком, женская группа путешествие | Xavotirni yopish |
| `/for-agencies` | turagentlik uchun mijoz, guruh turlari | турагентство клиенты ташкент, набор группы тур | B2B lid |
| `/guides/birinchi-marta-chet-elga` | chet elga birinchi marta, chet elga chiqish uchun nima kerak | первый раз за границу что нужно | Ma'lumot → bot |
| `/guides/turfirmani-tekshirish` | turfirmani tekshirish, turfirma aldadi | как проверить турфирму узбекистан | Ishonch → agentlik turlari |
| `/guides/yolgiz-sayohat-xavfsizligi` | yolg'iz sayohat, qizlar yolg'iz sayohat | безопасность в одиночном путешествии | Ayollar segmenti |
| `/guides/umra-litsenziyasini-tekshirish` | umra litsenziya tekshirish, umra firma | лицензия умра проверить | Oila, ota-onalar |
| `/guides/sayohat-sherigi-bilan-kelishuv` | sherik bilan xarajat bo'lish | как делить расходы в путешествии | Faollashuv |
| `/destinations/GE` va boshqalar | gruziyaga sayohat, gruziyaga sherik | поездка в грузию из ташкента, попутчик грузия | Yo'nalish talabi |
| `/price/GE` (haqiqiy ma'lumot bo'lsa) | gruziyaga sayohat narxi | сколько стоит поездка в грузию | Narx qidiruvi |
| `/visa` | o'zbek pasporti bilan vizasiz davlatlar | куда без визы с паспортом узбекистана | Katta ma'lumot so'rovi |

Qoidalar: "O'zbekistonda birinchi" va "kafolat" so'zlari ishlatilmaydi; har bir raqam yonida manba va sana; viza qoidalari kodga yozilmaydi — `/visa` sahifasi admin kiritgan, sanasi bor ma'lumotni ko'rsatadi.

## 3. Ega uchun: Google Search Console va Yandex Webmaster

Bu ishlar **faqat production domeni** uchun (staging indekslanmaydi). Pul talab qilmaydi. DNS yozuvini o'zgartirish kerak bo'lsa — buni ega o'zi qiladi.

### Google Search Console
1. https://search.google.com/search-console ga Google akkaunt bilan kiring.
2. "Add property" → **Domain** turini tanlang → domen nomini yozing.
3. Google bergan `TXT` yozuvini domen provayderingizning DNS paneliga qo'shing (ega qiladi). 5–60 daqiqadan keyin "Verify" bosing.
4. Chapda **Sitemaps** → `https://<domen>/sitemap.xml` ni kiriting → Submit.
5. **URL Inspection** da `https://<domen>/uz` va `https://<domen>/uz/faq` ni tekshirib, "Request indexing" bosing.
6. 3–7 kundan keyin **Enhancements** bo'limida "FAQ", "Breadcrumbs" xatolari yo'qligini ko'ring.

### Yandex Webmaster (rusiyzabon auditoriya uchun)
1. https://webmaster.yandex.com ga Yandex akkaunt bilan kiring → "Add site" → `https://<domen>`.
2. Tasdiqlash usuli: **DNS TXT** yozuvi (ega qiladi) yoki meta-teg (bu holda kod kerak — dasturchiga ayting, biz `verification` maydonini qo'shamiz).
3. **Indexing → Sitemap files** → `https://<domen>/sitemap.xml` qo'shing.
4. **Site information → Regionality** da hududni "Tashkent" deb ko'rsating.

### Tekshirish uchun bepul vositalar
- https://search.google.com/test/rich-results — sahifa manzilini kiriting, JSON-LD xatosiz ekanini ko'rsatadi.
- https://validator.schema.org — tuzilgan ma'lumotni umumiy tekshirish.
- Telegram'ga sahifa havolasini yuborib, rasm va sarlavha chiqishini ko'ring.

## 4. Nimani o'lchaymiz

| Ko'rsatkich | Qayerda | Qachon qaraymiz |
|---|---|---|
| Ko'rsatishlar (impressions), bosishlar, o'rtacha o'rin — har bir sahifa va so'rov bo'yicha | Search Console → Performance | Haftada 1 marta |
| Qaysi so'rovlar bilan kelishyapti (gipotezalarni tasdiqlash yoki almashtirish) | Search Console → Queries; Yandex → Search queries | 4 haftadan keyin |
| Indekslangan sahifalar soni, xatolar | Search Console → Pages | Haftada 1 marta |
| JSON-LD xatolari (FAQ, Breadcrumbs) | Search Console → Enhancements | Har deploydan keyin |
| Qidiruvdan kelganlar sahifalarda nima qiladi | PostHog: `pageview` (`path`, `referrer`) | Oyda 1 marta |
| Qidiruvdan botga o'tish | Hozircha **aniq o'lchanmaydi** (pastga qarang) | — |

**Keyingi qadam (taklif, kod kerak):** sahifalardagi "Telegram'da boshlash" tugmasi botga manba belgisisiz o'tadi. Uni `start=src_seo_<sahifa>` bilan yuborsak, PostHog'da qaysi qo'llanma ro'yxatdan o'tish keltirganini ko'ramiz. Bu bot havolasi formatiga tegadi — alohida PR bilan, ega roziligi bilan.

## 5. Kontentni yangilash

- Qo'llanmalar `src/content/guides/*.ts` fayllarida (o'zbek, rus, ingliz). Matnni o'zgartirsangiz, `updated` sanasini ham yangilang.
- Yangi fakt faqat `docs/marketing/` da manbasi va sanasi bilan yozilgan bo'lsa qo'shiladi.
- Savol-javob matni `messages/pages/<til>.json` → `faq.items`. Javob mahsulot qanday ishlashiga mos bo'lishi shart — kod o'zgarsa, javobni ham yangilang.
- Yuridik eslatma: savol-javob va qo'llanmalar huquqiy maslahat emas; reklamaga chiqishdan oldin yurist ko'rib chiqsin (ayniqsa umra va turfirma qo'llanmalari).
