# Orqaga qaytarish (rollback)

## Kod (web yoki worker)

Har bir build ikki nom bilan saqlanadi: `:production` va `:prod-<git-sha>` (oldingi versiyalar GHCR'da turadi).

1. GitHub → Packages → `travel-buddy-web` (yoki `-worker`) → oldingi ishlagan versiyaning `prod-<sha>` nomini toping (yoki Actions → o'sha `release` ishidan).
2. Coolify → resurs → **Image tag** maydonini `prod-<sha>` ga o'zgartiring → **Redeploy**.
3. Tuzatilgach — tegni yana `production` ga qaytaring va yangi `release` ishga tushiring.

## Migratsiya

Migratsiyalar faqat jadval/ustun **qo'shadi** yoki bog'lanish qoidasini o'zgartiradi; eski kod yangi sxema bilan odatda ishlayveradi, shuning uchun avval kodni qaytaring. Sxemani qaytarish kerak bo'lsa:

| Migratsiya                         | Qaytarish                                                                                                                                                                        |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `0002` onboarding_drafts           | `DROP TABLE onboarding_drafts;`                                                                                                                                                  |
| `0013` account_erasure_and_retries | yangi ustunlar zararsiz — qoldiring. FK qoidalarini qaytarish shart emas (eski qoida o'chirishni to'sib qo'yardi). `DROP INDEX reviews_once;` faqat sharhlar bilan muammo bo'lsa |
| `0016` first_touch_source          | `ALTER TABLE users DROP COLUMN first_source;` (faqat manba statistikasi yo'qoladi; eski kod ustunni ishlatmaydi) |
| `0017` trust_compliance | Faqat qo'shadi; eski kod yangi ustunlarni e'tiborsiz qoldiradi — kodni qaytarish kifoya. To'liq qaytarish (umra litsenziyalari va 2FA ma'lumotlari yo'qoladi): avval `update trips set status = 'open' where hidden_by_licence_at is not null;` so'ng `DROP TABLE admin_mfa; DROP TABLE agency_licences; ALTER TABLE sessions DROP COLUMN mfa_verified_at; ALTER TABLE trips DROP COLUMN is_umrah, DROP COLUMN hidden_by_licence_at;` va `delete from drizzle.__drizzle_migrations where created_at = (select max(created_at) from drizzle.__drizzle_migrations);` |
| `0018` api_tokens                  | Avval mobil token kodini qaytaring, keyin: `DELETE FROM sessions WHERE kind = 'api'; ALTER TABLE sessions DROP COLUMN client, DROP COLUMN kind; DROP TYPE session_kind;`         |

Boshqa migratsiyalar uchun avval `docs/decisions.md`ga qarang; shubha bo'lsa — baza nusxasidan tiklash.

## Baza

`docs/runbooks/restore.md` → "Haqiqiy avariyada". **Faqat ega ruxsati bilan.** Avval web va worker to'xtatiladi.
