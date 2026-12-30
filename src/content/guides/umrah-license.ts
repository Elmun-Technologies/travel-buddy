import type { Guide } from "./types";

const LICENCE = { source: "Spot.uz", date: "2026-11-04" };
const DOHA = { source: "Kun.uz", date: "2026-03-02" };

export const umrahLicense: Guide = {
  slug: "umra-litsenziyasini-tekshirish",
  published: "2026-12-16",
  updated: "2026-12-16",
  image: { file: "samarkand.jpg", width: 1200, height: 800 },
  ctaHref: "/faq",
  links: ["/faq", "/for-agencies", "/safety"],
  destinations: ["SA"],
  related: ["turfirmani-tekshirish", "yolgiz-sayohat-xavfsizligi"],
  text: {
    uz: {
      title: "Umra firmasining litsenziyasini qanday tekshirish kerak",
      description:
        "Umraga pul berishdan oldin: firmadan litsenziyani so'rash, shartnoma, to'lov hujjati va rejalar o'zgarsa nima bo'lishini aniqlash.",
      lead: "Ko'pchilik umraga tanishning tanishi orqali, pulni naqd berib boradi. Pul berishdan oldin bir necha daqiqa ajratib, firmani tekshiring — ayniqsa ota-onangiz uchun.",
      sections: [
        {
          h: "Qonun nima deydi",
          p: [
            "Umra — alohida litsenziya talab qiladigan faoliyat. Firmani tanlashdan oldin buni bilish kifoya.",
          ],
          facts: [
            {
              text: "Umra safarlari 2024-yildan Din ishlari qo'mitasi beradigan alohida litsenziya bilan tashkil qilinadi; Samarqandda litsenziyasiz firma to'rt kishidan $5 000 olgani aniqlangan.",
              ...LICENCE,
            },
          ],
        },
        {
          h: "1. Litsenziyani so'rang",
          p: [
            "Firmadan umra uchun litsenziyasini va uning raqamini so'rang. Bu odobsizlik emas: halol firma litsenziyasini o'zi ko'rsatadi. Litsenziyadagi firma nomi shartnomadagi nom bilan bir xil bo'lishi kerak.",
          ],
        },
        {
          h: "2. Shartnoma va to'lov hujjati",
          p: [
            "Yozma shartnomada narx, sanalar, mehmonxona, transport va nimalar kirmasligi aniq yozilsin. Har bir to'lov uchun firma nomidan kvitansiya oling, naqd pulni hujjatsiz bermang.",
          ],
          list: [
            "Litsenziya raqami va firma nomi",
            "Shartnoma: narx, sanalar, nimalar kiradi",
            "Qaytarish sharti",
            "Har bir to'lov uchun hujjat",
          ],
        },
        {
          h: "3. Rejalar o'zgarsa nima bo'ladi",
          p: [
            "Safar to'xtatilishi yoki reys o'zgarishi mumkin. Shunday holatda pul qanday qaytishini va firma sizni qanday qaytarishini oldindan so'rang, javob shartnomada bo'lsin.",
          ],
          facts: [
            {
              text: "2026-yil mart oyida umra safarlari to'xtatilgan va Dohada 48 nafar O'zbekiston fuqarosi qolib ketgan.",
              ...DOHA,
            },
          ],
        },
        {
          h: "4. Yaqinlaringiz xabardor bo'lsin",
          p: [
            "Kim boryapti, qaysi firma bilan, qaysi mehmonxonada — buni oilada kamida bir kishi bilsin. Firma telefonidan tashqari guruh rahbarining raqamini ham yozib oling.",
          ],
        },
        {
          h: "Bizda qanday",
          p: [
            "Bizda tur joylaydigan agentlik litsenziya yoki ro'yxatdan o'tganlik hujjatlarini yuklaydi va admin tasdiqlaydi. Platforma pul ushlamaydi — shartnoma va to'lov sizning firma bilan o'rtangizda, shuning uchun litsenziyani baribir o'zingiz so'rang.",
          ],
        },
      ],
      cta: {
        title: "Savollaringiz bormi?",
        text: "Agentliklar, to'lov va xavfsizlik haqida qisqa javoblar.",
        label: "Savol-javob",
      },
    },
    ru: {
      title: "Как проверить лицензию фирмы, организующей умру",
      description:
        "Прежде чем платить за умру: попросить лицензию, проверить договор и платёжный документ, узнать, что будет, если планы изменятся.",
      lead: "Многие едут на умру через знакомых знакомых и платят наличными. Прежде чем отдавать деньги, потратьте несколько минут на проверку фирмы — особенно если едут родители.",
      sections: [
        {
          h: "Что говорит закон",
          p: [
            "Умра — деятельность, для которой нужна отдельная лицензия. Это главное, что стоит знать при выборе фирмы.",
          ],
          facts: [
            {
              text: "С 2024 года умра организуется по отдельной лицензии, которую выдаёт Комитет по делам религий; в Самарканде выявлена фирма без лицензии, взявшая $5 000 с четырёх человек.",
              ...LICENCE,
            },
          ],
        },
        {
          h: "1. Попросите лицензию",
          p: [
            "Попросите у фирмы лицензию на умру и её номер. Это не невежливо: честная фирма покажет лицензию сама. Название фирмы в лицензии должно совпадать с названием в договоре.",
          ],
        },
        {
          h: "2. Договор и платёжный документ",
          p: [
            "В письменном договоре должны быть указаны цена, даты, гостиница, транспорт и что не входит. За каждый платёж берите квитанцию от имени фирмы, не отдавайте наличные без документа.",
          ],
          list: [
            "Номер лицензии и название фирмы",
            "Договор: цена, даты, что входит",
            "Условия возврата",
            "Документ на каждый платёж",
          ],
        },
        {
          h: "3. Что будет, если планы изменятся",
          p: [
            "Поездку могут приостановить, рейс — перенести. Заранее спросите, как в таком случае вернут деньги и как фирма вернёт вас домой; ответ должен быть в договоре.",
          ],
          facts: [
            {
              text: "В марте 2026 года поездки на умру были приостановлены, и в Дохе застряли 48 граждан Узбекистана.",
              ...DOHA,
            },
          ],
        },
        {
          h: "4. Пусть близкие знают",
          p: [
            "Кто едет, с какой фирмой, в какой гостинице — это должен знать хотя бы один человек в семье. Кроме телефона фирмы, запишите номер руководителя группы.",
          ],
        },
        {
          h: "Как у нас",
          p: [
            "Агентство, которое размещает туры у нас, загружает лицензию или документы о регистрации, и администратор их подтверждает. Платформа не держит деньги — договор и оплата между вами и фирмой, поэтому лицензию всё равно спросите сами.",
          ],
        },
      ],
      cta: {
        title: "Остались вопросы?",
        text: "Короткие ответы об агентствах, оплате и безопасности.",
        label: "Вопросы и ответы",
      },
    },
    en: {
      title: "How to check an umrah company's licence",
      description:
        "Before paying for umrah: ask for the licence, check the contract and payment receipt, and find out what happens if plans change.",
      lead: "Many people book umrah through a friend of a friend and pay in cash. Before handing over money, take a few minutes to check the company — especially if your parents are travelling.",
      sections: [
        {
          h: "What the law says",
          p: [
            "Umrah is an activity that needs its own licence. That is the key thing to know when choosing a company.",
          ],
          facts: [
            {
              text: "Since 2024 umrah trips are organised under a separate licence issued by the Committee on Religious Affairs; in Samarkand an unlicensed company was found to have taken $5,000 from four people.",
              ...LICENCE,
            },
          ],
        },
        {
          h: "1. Ask for the licence",
          p: [
            "Ask the company for its umrah licence and its number. It isn't rude: an honest company will show it. The company name on the licence should match the name on the contract.",
          ],
        },
        {
          h: "2. Contract and payment receipt",
          p: [
            "The written contract should state the price, dates, hotel, transport and what is not included. Get a receipt in the company's name for every payment; don't hand over cash without a document.",
          ],
          list: [
            "Licence number and company name",
            "Contract: price, dates, what is included",
            "Refund terms",
            "A receipt for every payment",
          ],
        },
        {
          h: "3. What happens if plans change",
          p: [
            "Trips can be suspended and flights moved. Ask in advance how the money will be returned and how the company will bring you home in that case; the answer should be in the contract.",
          ],
          facts: [
            {
              text: "In March 2026 umrah trips were suspended and 48 citizens of Uzbekistan were stranded in Doha.",
              ...DOHA,
            },
          ],
        },
        {
          h: "4. Keep your family informed",
          p: [
            "Who is going, with which company, in which hotel — at least one person in the family should know. Besides the company's phone, note the group leader's number.",
          ],
        },
        {
          h: "How it works here",
          p: [
            "An agency listing tours here uploads its licence or registration documents, and an admin approves them. The platform never holds money — the contract and payment are between you and the company, so ask for the licence yourself anyway.",
          ],
        },
      ],
      cta: {
        title: "Have questions?",
        text: "Short answers about agencies, payments and safety.",
        label: "Read the FAQ",
      },
    },
  },
};
