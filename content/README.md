# Sayohatdosh — agentli kunlik Reels konveyeri

> Kimlar uchun: marketing jamoasi va har kuni ishlaydigan Claude agenti.
> Maqsad: kuniga 1–2 ta tayyor Reels (25–45 s). Odam faqat ko‘rib chiqadi va Instagram’ga **o‘zi** joylaydi.

## 1. Qanday ishlaydi (oxiridan oxirigacha)

```
queue/*.md (status: ready)        ← ssenariylar navbati
      │  agent 1–2 tasini tanlaydi (rubrika almashadi, mavsum oynasi hisobga olinadi)
      ▼
ovoz (ElevenLabs → kredit bo‘lmasa VoiceLab)  →  so‘z vaqtlari (speech_to_text)
      ▼
kadrlar: repo fotolari (public/photos) + faqat 0 kreditli Adobe Stock + o‘zimiz chizgan ilova kartalari
      │  (pullik klip → "tasdiq kerak" ro‘yxatiga, litsenziyalanmaydi)
      ▼
specs/<id>/spec.json + cards.json  →  tools/cards.py → tools/render.py → tools/qa.py → tools/cover.py
      ▼
/mnt/project-files/sayohatdosh/content/<sana>-<raqam>-<slug>/
    video.mp4 · cover.png · caption.txt · voice.wav · meta.md
      ▼
queue faylida status: done, used-clips.txt yangilanadi, egaga qisqa o‘zbekcha xabar
```

Agent **hech qachon**: Instagram’ga joylamaydi, pul to‘lamaydi (pullik Stock, ElevenLabs overage, tarif oshirish), `main` ga commit qilmaydi.

## 2. Papkalar

| Joy | Nima | Gitda? |
|---|---|---|
| `content/queue/` | Ssenariylar navbati — bitta fayl = bitta video, frontmatter bilan | ha |
| `content/specs/<id>/` | Montaj spec (`spec.json`) va karta spec (`cards.json`) | ha (media/cards/stills — yo‘q) |
| `content/tools/` | `render.py`, `qa.py`, `cards.py`, `cover.py` (Pillow + numpy + ffmpeg) | ha |
| `content/used-clips.txt` | Ishlatilgan har bir kadr (asset id, litsenziya) | ha |
| `content/out/` | Vaqtinchalik renderlar | **yo‘q** |
| `/mnt/project-files/sayohatdosh/content/` | Tayyor videolar va litsenziyalangan Stock fayllar (`stock/`) | **yo‘q** (git emas) |

### Queue fayli frontmatter

```yaml
id: 02-turfirma-tekshir      # tartib raqami + slug
title: "Turfirmaga pul to‘lashdan oldin"
date: 2026-12-17             # eng erta chiqish sanasi
pain: 10                     # 03-ogriq-xaritasi.md dagi og‘riq
hook: 3                      # 30 ta hook ichidagi raqam
rubric: firibgarlik          # xavfsizlik-qizlar | firibgarlik | haqiqiy-narx | sherik-hikoya | mahsulot-demo | mavsum | viza
hook_type: ro'yxat           # savol | zid-fikr | ro'yxat | pov | narx | hikoya | afsona-fakt | demo | mavsum
voice: male-uz               # female-uz | male-uz | female-ru
status: ready                # draft | ready | in-progress | done | blocked
cta_code: src_ig_02turfir    # Telegram startapp kodi
window_note: "..."           # ixtiyoriy: mavsum oynasi yoki matn o‘zgarishi
```

Tanasi: `04-ssenariylar.md` dagi 8 blokli tuzilma (Hook · Muammo · Ochiq halqa · Qiymat 1 · Qiymat 2 · Burilish · Yechim · CTA), ovoz matni, 3 muqova varianti, caption, **Manba** qatori.

## 3. Ovozlar

| Ovoz | Xizmat | voice_id | Holat |
|---|---|---|---|
| Ayol, o‘zbekcha (asosiy) | ElevenLabs | *tanlanmagan — ega 3 ta namunadan tanlaydi* | kredit 29.12.2026 da yangilanadi |
| Ayol, o‘zbekcha (zaxira) | VoiceLab — “Safiya — Reassuring guide” | `voice_2785aabd-21b5-4cc7-9845-2230186ef7d9` | tanlandi; 16.12 da kredit tugagan |
| Erkak, o‘zbekcha (zaxira) | VoiceLab — “Amir — Warm storyteller” | `voice_8bae02c6-d078-4757-9d62-0fce6da23cf7` | boshqa loyihalarda ishlatilgan |

Matn qoidalari: raqamlar so‘z bilan, qisqartmalar ochiq, inglizcha so‘z yo‘q, pauza — “...”. API kalitlar faqat sirlar omborida.

## 4. Kadrlar qoidasi

1. Avval bepul manbalar: `public/photos` (Unsplash, `public/photos/CREDITS.md`), allaqachon litsenziyalangan Stock (`/mnt/project-files/sayohatdosh/content/stock/`), o‘zimiz chizgan **mahsulot illyustratsiyasi** kartalari (`tools/cards.py`: ilova matnlari `messages/uz.json` dan; ism, sharh, narx o‘ylab topilmaydi; “namuna” belgisi).
2. Adobe Stock: faqat `pricing: free` va litsenziya javobida kredit/narx so‘ralmasa. `confirmationRequired` yoki narx chiqsa — **tasdiqlamaydi**, asset id ni `meta.md` dagi “tasdiq kerak” ro‘yxatiga yozadi.
3. Madaniy filtr: juftlik/o‘pishish yo‘q, suzish kiyimi yo‘q, bazm/alkogol yo‘q, kiyim kamtarona, Markaziy Osiyo yuzlari ustun.
4. Har ishlatilgan kadr `used-clips.txt` ga; bitta klip ikki xil videoda takrorlanmaydi (repo fotolari bundan mustasno, lekin bir haftada ikki martadan ko‘p emas).

Kuzatilgan cheklov (16.12.2026): Adobe MCP orqali **video** litsenziyasi ishlamadi (“invalid request”), bepul **foto** — birinchisi ishladi, keyingilari ham xuddi shu xato bilan rad etildi (kunlik limit bo‘lishi mumkin). Agent har kuni bir marta urinib ko‘radi, majburlamaydi.

## 5. Montaj qoidalari (render.py shularni bajaradi)

- 1080×1920, 30 fps, H.264 + AAC 48 kHz; ovoz ≈ −14 LUFS (loudnorm), musiqa ovozdan 18 dB past; ovozsiz versiyada butun miks −14 LUFS.
- Safe zona: tepa 220 px, past 420 px, o‘ng 140 px — matn va kartalar shu chegarada.
- Hook matni va harakat 0-kadrda; kesim har 2,2–3,0 s; har kesimda blur-zoom o‘tish + yengil whoosh; har karta chiqishida “pop”.
- Subtitr so‘zma-so‘z (kinetik), y ≈ 1140 (59%), maksimal 2 qator, kalit so‘z sariq `#EEFF1F`; sarlavha shisha panelda.
- Musiqa — kodda sintez qilingan yumshoq pad (litsenziya muammosi yo‘q).
- Oxirgi ~2 s: end card “Telegram’da Sayohatdosh” + bot nomi.

## 6. Buyruqlar

```bash
cd content/specs/<id>
mkdir -p media && ln -sf ../../../../public/photos/*-1200.webp media/   # + kerakli Stock fayllar
python3 ../../tools/cards.py cards.json cards
python3 ../../tools/render.py spec.json stills --frames 0,1.5,18,34      # tez tekshiruv
python3 ../../tools/render.py spec.json ../../out/<id>.mp4               # to‘liq render (~2–3 daqiqa)
python3 ../../tools/qa.py ../../out/<id>.mp4 ../../out/<id>-qa           # ffprobe + kadrlar + LUFS
python3 ../../tools/cover.py media/<foto>.jpg ../../out/<id>-cover.png --lines "DADANG" "“YO‘Q” DESA?" --hl "“YO‘Q”" --chip "Faqat qizlar guruhi"
```

Ovoz bor bo‘lsa: `spec.json` da `"voice": "voice.wav"` va `"words": "words.json"` (speech_to_text dan `[{"w","t0","t1"}]`); sahna `start/end` lari gap chegaralariga moslanadi — shunda subtitr ovozga ±2 kadr aniqlikda tushadi.

## 7. Kunlik ish

Aniq buyruq (prompt) — [`DAILY-ROUTINE.md`](DAILY-ROUTINE.md).
