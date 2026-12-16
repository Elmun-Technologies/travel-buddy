# ID hujjatlari va selfi uchun alohida ombor (O'zbekistonda)

## Nima uchun

O'zbekiston qonuniga ko'ra fuqarolarning **biometrik ma'lumotlari** (pasport/ID rasmi va yuz rasmi — selfi) O'zbekiston hududidagi serverda saqlanishi kerak ([F] Kun.uz, 04.08.2026; `docs/marketing/01-strategiya.md`, 4-bo'lim). Asosiy fayl omborimiz (SeaweedFS) esa Helsinki'dagi serverda turadi.

Shuning uchun ilova ID hujjati va selfini **alohida** S3-mos omborga yozadi. Qolgan hamma rasm (profil, chat, albom, agentlik hujjatlari, umra litsenziyasi rasmi) avvalgidek asosiy omborda qoladi.

## Hozirgi holat (sozlanmaguncha)

- Production'da `ID_S3_*` o'zgaruvchilari bo'lmasa, **ID tasdiqlash yuklash o'chiq**: Profil → "ID tasdiqlash" sahifasida "hozircha mavjud emas" chiqadi. Ilovaning qolgan qismi ishlayveradi.
- Web va worker ishga tushganda logda katta `WARNING` chiqadi (Coolify → resurs → Logs).
- Staging va lokal muhitda sozlanmagan bo'lsa, fayllar diskdagi papkaga yoziladi (sinov uchun).

## Provayder tanlash (qaror — egada)

Kerak bo'lgani: O'zbekistondagi data-markazda joylashgan **S3-mos** (Amazon S3 API bilan ishlaydigan) obyekt ombori. Tanlashda so'rang:

1. Ma'lumotlar jismonan O'zbekistonda turadimi (yozma tasdiq)?
2. S3 API (endpoint, access key, secret key, bucket) beradimi?
3. Bucket'ni **yopiq** (public emas) qilib bo'ladimi?
4. Shaxsiy ma'lumotlar operatori sifatida reyestrga kiritilganmi; shartnoma va narx.

Biz provayder tanlamadik va hech qayerda ro'yxatdan o'tmadik — bu pul va shartnoma talab qiladi.

## Ulash (provayder tanlangach)

1. Provayder panelida **yopiq** bucket yarating (masalan `tb-id`). Public access — o'chiq.
2. Faqat shu bucket'ga ruxsati bor kalit (access key + secret key) yarating.
3. Coolify → **web** va **worker** (ikkalasiga ham — worker 30 kundan keyin fayllarni o'chiradi) → Environment Variables:

   | Nomi                      | Qiymat                                                           |
   | ------------------------- | ---------------------------------------------------------------- |
   | `ID_S3_ENDPOINT`          | provayder bergan manzil, masalan `https://s3.provayder.uz`       |
   | `ID_S3_REGION`            | provayder bergan region (bo'lmasa `us-east-1`)                   |
   | `ID_S3_BUCKET`            | `tb-id`                                                          |
   | `ID_S3_ACCESS_KEY_ID`     | kalit                                                            |
   | `ID_S3_SECRET_ACCESS_KEY` | maxfiy kalit                                                     |
   | `ID_S3_FORCE_PATH_STYLE`  | ixtiyoriy; provayder "virtual-host" uslubini talab qilsa `false` |

4. **Redeploy** (web va worker). Logda `WARNING` yo'qolganini tekshiring.
5. Sinov: staging'da ID tasdiqlashni yuboring → admin panel → ID tekshiruv → rasmlar ochiladi → provayder panelida `id/...` fayllar paydo bo'ldi.

## Eski fayllar

Bu o'zgarishdan oldin yuborilgan ID rasmlari asosiy omborda qolgan. Ilova ularni o'sha yerdan o'qiy oladi va qaror qilingandan **30 kun** o'tgach worker ikkala omborda ham o'chiradi. Kutilmagan (hali ko'rib chiqilmagan) so'rovlar bo'lsa — ularni tezroq ko'rib chiqing, shunda 30 kunlik hisob boshlanadi.

## Vaqtinchalik istisno (tavsiya etilmaydi)

`ID_STORAGE_MODE=shared` — ID rasmlarini yana asosiy omborga yozadi. Production'da har ishga tushishda logga ogohlantirish chiqadi. Faqat yurist bilan kelishilgan qisqa muddatga ishlating, keyin o'chiring.

## 30 kunlik o'chirish

O'zgarmadi: qaror qilingan so'rovning hujjat va selfi rasmlari 30 kundan keyin o'chiriladi, bazada faqat holat ("ID ✓") qoladi.
