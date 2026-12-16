# Admin panelga ikki bosqichli kirish (2FA)

Admin panel ortida ID hujjatlari va moderatsiya turadi. Shuning uchun Telegram orqali kirishdan tashqari telefondagi **autentifikator ilovasi** (Google Authenticator, Microsoft Authenticator, 1Password, Bitwarden va h.k.) bergan 6 xonali kod ham so'raladi.

Avvalgi qoidalar o'zgarmadi: admin — Telegram ID'si `ADMIN_TELEGRAM_IDS`da bo'lgan odam, admin huquqi faqat 12 soatdan yangi sessiyada ishlaydi.

## Sozlash (bir marta, texnik mas'ul)

1. Kalit yarating (Mac Terminal): `openssl rand -base64 32` — chiqqan qatorni hech kimga yubormang.
2. Coolify → **web** → Environment Variables → `ADMIN_TOTP_KEY` = o'sha qator. (Worker'ga kerak emas.) Redeploy.
   - Bu kalit autentifikator sirlarini bazada shifrlaydi. **O'zgartirmang**: o'zgarsa, hamma adminlar autentifikatorni qayta ulashi kerak bo'ladi (pastdagi "Qulf bo'lib qolsa").
3. Har bir admin o'zi ulaydi (keyingi bo'lim).
4. Hamma admin ulagach: `ADMIN_2FA_REQUIRED` = `1` → Redeploy. Shundan keyin autentifikatorsiz admin panelga hech kim kira olmaydi.

`ADMIN_2FA_REQUIRED` bo'lmasa, ulash ixtiyoriy (admin bosh sahifasida eslatma chiqadi). Lekin kim bir marta ulagan bo'lsa, unga har doim so'raladi.

## Birinchi admin (va har bir yangi admin) — ulash

1. Ilovadan chiqing va **Telegram orqali qayta kiring** (xavfsizlik uchun ulash faqat yangi kirishdan keyin 15 daqiqa ichida mumkin).
2. Profil → "Admin panel" (yoki `/uz/admin`) → "Autentifikatorni ulash".
3. Telefonda autentifikator ilovasi → "Hisob qo'shish" → "Kalitni kiritish" → sahifadagi kalitni yozing (yoki "Ilovada ochish" havolasini telefonda bosing).
4. Ilova ko'rsatgan 6 xonali kodni kiriting → **10 ta zaxira kod** chiqadi. Ularni qog'ozga yoki parol menejeriga yozing — boshqa ko'rsatilmaydi.

Shundan keyin har safar Telegram orqali kirganda admin panel kod so'raydi.

## Telefon yo'qolsa

- **Zaxira kod**: kod so'raladigan sahifada "Telefon yo'qmi? Zaxira kod bilan kirish". Har bir kod bir marta ishlaydi. Kirgach, admin bosh sahifasida "Yangi zaxira kodlar" bilan yangilarini oling.
- **Zaxira kodlar ham yo'q**: boshqa admin → Admin panel → Foydalanuvchilar → odamni toping → "2FA'ni tiklash". U keyingi kirishda autentifikatorni qayta ulaydi. Bu harakat audit logga yoziladi.

## Qulf bo'lib qolsa (yagona admin, kodlar yo'q)

Faqat ega ruxsati bilan, texnik mas'ul bajaradi:

1. Coolify → Postgres resursi → Terminal: `psql -U postgres -d <baza>`.
2. Adminning user ID'sini toping: `select user_id from auth_accounts where provider = 'telegram' and provider_user_id = '<Telegram ID>';`
3. `delete from admin_mfa where user_id = '<user_id>';`
4. Admin Telegram orqali qayta kiradi va 15 daqiqa ichida autentifikatorni qayta ulaydi.
5. Audit uchun: `insert into audit_logs (action, target_type, target_id, meta) values ('mfa.reset', 'mfa', '<user_id>', '{"by":"operator"}');`

## Himoya tafsilotlari

- Kod: RFC 6238 (30 soniyalik, 6 xonali, SHA-1 — hamma ilovalar bilan mos), ±30 soniya farqqa ruxsat. Bir kod ikki marta qabul qilinmaydi.
- Urinishlar: har admin uchun 5 daqiqada 5 ta, kuniga 20 ta (kod va zaxira kod birga).
- Sir bazada AES-256-GCM bilan shifrlangan; zaxira kodlarning faqat SHA-256 xeshi saqlanadi.
- Audit logda: `mfa.enrol` (ulandi), `mfa.verify` (kod to'g'ri), `mfa.fail` (noto'g'ri), `mfa.recovery` (zaxira kod), `mfa.codes` (yangi zaxira kodlar), `mfa.reset` (tiklandi).
