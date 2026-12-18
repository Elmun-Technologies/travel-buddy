# Sayohatdosh — kunlik video konveyeri (Adobe Stock + ElevenLabs + Claude Code)

> Maqsad: kuniga 1–2 ta Reels (25–45 s), haftasiga 7–14 ta. Har video sayohatchining aniq og‘rig‘idan boshlanadi.
> Bu hujjatni montajni bajaradigan Claude Code sessiyasi o‘qiydi.

## 1. Haftalik ritm (bitta odam + Claude Code)

| Kun | Ish | Kim |
|---|---|---|
| Dushanba | 7–14 ssenariy (og‘riq xaritasi + rubrika jadvali bo‘yicha), faktlar manbasi bilan | Claude yozadi, marketolog tasdiqlaydi |
| Seshanba | ElevenLabs ovozlari + so‘z vaqtlari; Adobe Stock’dan kadr tanlash va litsenziya | Claude ovoz qiladi; **litsenziyani siz tasdiqlaysiz** |
| Chorshanba–payshanba | Montaj va render (HyperFrames/ffmpeg, 1080×1920), SFX | Claude Code |
| Juma | QA, muqova, caption, rejalashtirish | Marketolog joylaydi |

[T] Joylashni (post) faqat odam qiladi: Instagram’ga avtomatik chiqarish akkaunt xavfsizligi va qonun uchun xavfli.

## 2. Papka tuzilishi (alohida `sayohatdosh-content` repo yoki shu loyihada `content/`)

```
content/
  scripts/2027-02-08-dadang-ruxsat.md   # ssenariy (frontmatter: rubrika, og‘riq, hook turi, ovoz, CTA kodi)
  voice/2027-02-08-dadang-ruxsat.mp3    # ElevenLabs
  voice/2027-02-08-dadang-ruxsat.json   # so‘z vaqtlari (subtitr uchun)
  stock/licensed/                        # faqat litsenziyalangan kliplar (gitga emas — saqlash joyiga)
  stock/used-clips.txt                   # bir klip ikki marta ishlatilmaydi
  renders/2027-02-08-dadang-ruxsat.mp4
  covers/2027-02-08-dadang-ruxsat.png
```

Ssenariy frontmatter namunasi:

```yaml
rubric: xavfsizlik-qizlar     # haqiqiy-narx | viza | sherik-hikoya | xavfsizlik-qizlar | sherik-doska | agentlik-tur
pain: 13                      # og‘riq xaritasidagi raqam
hook_type: story              # savol | zid-fikr | ro'yxat | pov | narx | hikoya | afsona-fakt
voice: female-uz              # female-uz | male-uz | female-ru
cta_code: src_ig_0208a        # startapp kodi
facts:
  - claim: "..."
    source: "https://..."
    date: "2026-11-04"
```

## 3. Ovoz: ElevenLabs

- Ikki asosiy ovoz: **ayol (o‘zbekcha)** — xavfsizlik va qizlar rubrikasi; **erkak (o‘zbekcha)** — narx, viza, mantiq. Ruscha versiya uchun alohida ovoz.
- Ovoz tanlash: ElevenLabs ovozlar ro‘yxatidan 3 tasini sinab, jamoa bilan bir marta tanlaymiz va `voice_id` ni shu faylga yozamiz. Keyin o‘zgartirmaymiz (brend ovozi).
- Matn qoidasi: raqamlar so‘z bilan (“to‘rt yuz sakson ming so‘m”), qisqartmalar ochilgan, inglizcha so‘z yo‘q, pauza — yangi qator yoki “...”.
- [T] Hajm: 1 video ≈ 90 so‘z ≈ 600–700 belgi; haftasiga 14 video ≈ 10 ming belgi, oyiga ≈ 40–45 ming belgi + qayta yozishlar. Tarifingiz limitini shu bilan solishtiring.
- API kalit faqat `.env` / sirlar omborida, repoga yozilmaydi.

## 4. Kadrlar: Adobe Stock

- Qidiruv so‘zlari ssenariydagi “kadr g‘oyasi” ustunidan: inglizcha, aniq (masalan `young women friends airport Central Asia`, `Istanbul Galata tram`, `phone notification closeup hands`).
- Filtr (qonun va madaniyat): juftlik/o‘pishish yo‘q; suzish kiyimi va bazm yo‘q; ayollar kiyimi kamtarona; Markaziy Osiyo yuzlari ustun.
- [T] **Video litsenziya qimmat** (rasmga qaraganda ko‘p kredit). Shuning uchun aralash:
  1. Ilova ekranidan yozuv (bepul, eng ishonchli) — har videoda 3–6 soniya.
  2. Jamoaning o‘z telefon kadrlari (Toshkent aeroporti, vokzal, qo‘l, telefon).
  3. Adobe Stock — shahar va manzara plani, 1 videoda 2–4 klip.
  4. Keyin — foydalanuvchilarning safar videolari (rozilik bilan, o‘z ovozimiz va matnimiz bilan; Instagram qoidasi: o‘zgartirmasdan qayta joylash qamrovni kesadi, TechCrunch 30.04.2026).
- Har litsenziya xarid — pul sarfi, shuning uchun haftalik ro‘yxatni siz tasdiqlaysiz. `used-clips.txt` ga yoziladi.

## 5. Montaj: Claude Code

Tartib (`reels-montaj` uslubi):
1. Ssenariy → 2. ElevenLabs ovoz + so‘z vaqtlari → 3. Kadr ro‘yxati (har ~3 s) → 4. HyperFrames kompozitsiya 1080×1920, 30 fps → 5. SFX va miks → 6. Render → 7. QA.

Kompozitsiya qoidalari:
- Safe zona: tepadan 220 px, pastdan 420 px, o‘ngdan 140 px bo‘sh.
- Hook birinchi 1,5 soniyada: katta matn + harakat.
- Subtitr ekran o‘rtasida (y ≈ 45–60%), 2 qatordan oshmaydi, kalit so‘z brend rangida.
- Kadr ~3 soniyada almashadi. Ovoz ≈ −14 LUFS, musiqa ovoz ostida −14…−18 dB.
- Narx ekranda faqat so‘mda. Viza da’vosi yonida kichik “manba · sana”.
- Oxirgi 2 soniya: logo + “Telegram’da Sayohatdosh” + bot nomi.
- Ketma-ket ikki video bir xil tuzilishda bo‘lmaydi (hook turi, rang aksenti, ritm almashadi).

QA (joylashdan oldin):
- 0, 1,5 s, o‘rta va oxirgi kadrni ko‘z bilan tekshirish: safe zona, subtitr o‘qiladimi.
- Ovoz/subtitr sinxroni ±2 kadr.
- Narx so‘mda, juftlik kadri yo‘q, fakt manbasi frontmatter’da.
- MP4 + muqova PNG + caption + startapp havola.

## 6. Kontent miksi (har 14 video)

| Rubrika | Soni | Ovoz |
|---|---|---|
| Xavfsizlik va qizlar | 3 | Ayol |
| Haqiqiy narx | 2 | Erkak |
| Viza va hujjatlar (manbali) | 2 | Erkak |
| Firibgarlikdan saqlanish | 2 | Erkak/ayol |
| Mahsulot demo (ilova ekrani) | 2 | Ayol |
| “Sherik qidiryapman” doskasi (haqiqiy safarlar) | 2 | Ayol |
| Agentlik guruh turi (“Hamkor” belgisi bilan) | 1 | Erkak |

[T] Ishga tushirish oyi Ramazonga to‘g‘ri keladi: fevralda xavfsizlik, firibgarlik va Navro‘zga tayyorgarlik ulushi yuqori, bazm yoki plyaj kadri yo‘q.

## 7. Video ko‘rsatkichlari (har hafta)

- 3 soniyalik ushlab qolish ≥ 60%, o‘rtacha ko‘rish ≥ 50% davomiylik.
- Sends per reach ≥ 1% (Instagram yangi akkauntlar uchun asosiy signal deb aytgan).
- Har video startapp kodi bo‘yicha: Mini App ochilishi va profil.
- Eng yaxshi 2 videoni pullik tarqatishga beramiz (hamkorlik reklamasi yoki oddiy Reels reklama), yomonlarini qayta yozamiz.

## 8. Caption havolasi va manba kodi

Har video, bio va post havolasida o'z **manba kodi** bo'ladi — shunda Admin → **Manbalar** sahifasida qaysi video ro'yxatdan o'tish va to'ldirilgan profil keltirganini ko'ramiz (PostHog'da ham `source`).

- Kod: `src_ig_<video>` — faqat kichik lotin harflari, raqamlar va `_`, `src_ig_` dan keyin 40 belgigacha. Masalan ssenariy `2027-02-08-dadang-ruxsat` → `src_ig_0208_dadang`.
- Caption (Mini App'ni darrov ochadi): `https://t.me/<bot>?startapp=src_ig_0208_dadang`
- Bio yoki story havolasi botga: `https://t.me/<bot>?start=src_ig_bio`
- Saytga yuborilsa: `https://<domen>/uz?src=src_ig_bio`
- Ssenariy frontmatter'idagi `cta_code` shu kodning o'zi bo'ladi. Bitta video — bitta kod; kodni keyin o'zgartirmang.
- Xato kod (bosh harf, chiziqcha `-`, `src_instagram` kabi kanalsiz) jim o'tkazib yuboriladi va "direct" bo'lib qoladi — joylashdan oldin bir marta havolani bosib tekshiring.
- Birinchi tegish hisoblanadi: Mini App havolasida akkaunt ochilganda kod darrov yoziladi; saytga `?src=` bilan kelgan odam 30 kun ichida o'sha brauzerda ro'yxatdan o'tsa ham manba o'sha kod bo'lib qoladi.
