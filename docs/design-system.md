# Dizayn tizimi "Clay"

Manba: `docs/design-handoff/design/screens/UI-Kit.png` va `design/source/*.dc.html`. Jonli namuna: `/uz/dev/ui` (production'da ochilmaydi).

## Tokenlar (`src/app/globals.css`)

| Token (Tailwind)                 | Qiymat            | Qayerda                                           |
| -------------------------------- | ----------------- | ------------------------------------------------- |
| `bg-background`                  | #EDEDED           | sahifa foni                                       |
| `bg-card`                        | #FFFFFF           | panel va kartalar                                 |
| `bg-ink` / `text-ink`            | #0B0B0B           | matn, asosiy tugma, urg'u paneli                  |
| `bg-ink-2`                       | #2A2A2A           | "Ilgari / Muammo" paneli                          |
| `text-muted-foreground`          | #5F5F5F           | izoh (AA kontrast)                                |
| `border-line`                    | #DADADA           | ajratgich                                         |
| `border-input`                   | #CFCFCF           | input va chip chegarasi                           |
| `bg-blue`                        | #0A5CFF           | "Endi" paneli, havola, faol holat                 |
| `bg-blue-soft` / `text-blue-ink` | #E8F0FF / #0A3FB0 | eslatma bloklari                                  |
| `bg-signal`                      | #F3EE1C           | **faqat** bosh harakat (↗) yoki bitta muhim raqam |
| `success` / `danger`             | #16A34A / #E5484D | holatlar                                          |

Burchaklar: `rounded-panel` 22px (md'dan 28px), `rounded-card` 18px, `rounded-button` 14px, chip/teg `rounded-full`.
Shrift: `font-display` — Inter Tight 400, −0.03em, qator 1.02 (sarlavhalar); matn — Inter 15px.
Harakat: `press` (bosilganda 0.98, 180ms, `prefers-reduced-motion` hurmat qilinadi). Soya deyarli yo'q.
Ikonkalar: ingichka chiziqli SVG (1.5–1.8), emoji yo'q.

## Brend (v1.0, 16.12.2026)

To'liq qoidalar: `docs/brand/brandbook.md` (platforma, ovoz, logo, rang, shrift, foto/video, shablonlar); tokenlar: `docs/brand/tokens.json` — qiymatlar shu jadval bilan bir xil.

- Logo: "S-yo'l" belgisi (S shaklidagi yo'l, uchlarida ikki sayohatchi) + `sayohatdosh` wordmark. Fayllar: `public/brand/` (`logo.svg`, `logo-on-dark.svg`, `logo-on-blue.svg`, `mark.svg`, `mark-on-dark.svg`, `app-icon.svg`, `avatar-640.png`).
- Ikonkalar: `src/app/icon.svg`, `src/app/apple-icon.png`, `src/app/favicon.ico` (16–48 px uchun qalinroq chiziq).
- Ko'k (#0A5CFF) — brend rangi; sariq (#F3EE1C) — faqat bitta urg'u; sariq matn oq/kulrang fonda ishlatilmaydi.
- Wordmark egri chiziqlarga aylantirilgan, uni Inter Tight bilan qayta termang.
- Harakat: `public/brand/loader.svg` (yuklanish, ikki nuqta uchrashadi), `reveal-mark.svg` va `splash-mark-blue.svg` (logo paydo bo'lishi, SMIL). Qoidalar: `docs/brand/brandbook.md` §11.

## Komponentlar

- `src/components/clay.tsx`: `Panel` (light/dark/blue/signal/soft), `Display`, `Tag`, `Chip`, `Segmented`, `StepHeader`, `ArrowBadge`, `FieldBlock`, `BigButton`, `clayInput`.
- `src/components/telegram-actions.tsx`: `MainAction` (Telegram MainButton yoki web'da pastki tugma; `href` bilan — oddiy havola), `BackAction`, `TelegramInit` (sarlavha rangi, expand).
- `src/lib/telegram-webapp.ts`: Mini App API, `haptic.select/success/error`.

## Qoidalar

- Birinchi Mini App, keyin web. 390px'da gorizontal skroll yo'q, bosiladigan joylar ≥ 44px.
- Har ekranda bitta asosiy harakat — `MainAction`.
- Sariq faqat bitta joyda. Kartaning asosiy rasmi — joy fotosi, odam portreti emas.
- Matnlar faqat `messages/*.json` orqali; ohang — `product-decisions.md` §1.
