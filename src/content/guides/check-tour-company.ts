import type { Guide } from "./types";

const FRAUD = { source: "Kun.uz", date: "2025-10-03" };
const UMRAH = { source: "Spot.uz", date: "2026-11-04" };

export const checkTourCompany: Guide = {
  slug: "turfirmani-tekshirish",
  published: "2026-12-16",
  updated: "2026-12-16",
  image: { file: "istanbul-galata.jpg", width: 1200, height: 800 },
  ctaHref: "/trips",
  links: ["/for-agencies", "/faq", "/safety"],
  destinations: ["TR", "AE", "GE"],
  related: ["umra-litsenziyasini-tekshirish", "birinchi-marta-chet-elga"],
  text: {
    uz: {
      title: "Turfirmani pul to'lashdan oldin qanday tekshirish kerak",
      description:
        "Turga pul to'lashdan oldin firmaning ro'yxatdan o'tganini, shartnomani, qaytarish shartlarini va to'lov hujjatini tekshirish bo'yicha qisqa ro'yxat.",
      lead: "Chiroyli reklama va tanish blogerning tavsiyasi firma halol ekanini isbotlamaydi. Oldindan to'liq to'lashdan oldin besh narsani tekshiring.",
      sections: [
        {
          h: "Nega bu muhim",
          p: [
            "Tur oldindan to'lanadi, safar esa haftalar yoki oylar o'tib boshlanadi. Shu oraliqda firma yopilib qolsa, pulni qaytarish qiyin bo'ladi.",
          ],
          facts: [
            {
              text: "Bir turfirma 30 dan ortiq mijozdan pul olib, faoliyatini to'xtatgan; jinoyat ishi ochilgan. Firma blogerlar orqali reklama qilingan.",
              ...FRAUD,
            },
          ],
        },
        {
          h: "1. Firma rasman ro'yxatdan o'tganmi",
          p: [
            "Yuridik nomi va STIR (INN) raqamini so'rang, ofis manzili haqiqiy ekanini tekshiring. Shaxsiy kartaga «tezroq bo'lsin» deb pul so'rash — ogohlantiruvchi belgi.",
            "Faoliyat turi litsenziya talab qilsa (masalan, umra), litsenziya raqamini so'rang. Halol firma uni o'zi ko'rsatadi.",
          ],
          facts: [
            {
              text: "Umra 2024-yildan alohida litsenziya bilan tashkil qilinadi; Samarqandda litsenziyasiz firma to'rt kishidan $5 000 olgani aniqlangan.",
              ...UMRAH,
            },
          ],
        },
        {
          h: "2. Shartnoma bormi",
          p: [
            "Yozma shartnomada narx, sanalar, nimalar kiradi va nimalar kirmasligi, firma rekvizitlari aniq yozilgan bo'lishi kerak. Og'zaki va'da shartnoma emas.",
          ],
        },
        {
          h: "3. Pul qaytarish sharti",
          p: [
            "Safar bekor bo'lsa yoki siz bora olmasangiz, qancha pul qaytishini va qaysi muddatda qaytishini so'rang. Bu shart shartnomada yozilgan bo'lsin.",
          ],
        },
        {
          h: "4. To'lov hujjati",
          p: ["Har bir to'lov uchun firma nomidan kvitansiya yoki chek oling. Naqd pulni hujjatsiz bermang."],
        },
        {
          h: "5. Haqiqiy mijozlar fikri",
          p: [
            "Reklama postlari emas, shu firma bilan safarga borgan odamlarning fikrini so'rang. Juda arzon narx va «bugun to'lamasangiz, joy qolmaydi» degan bosim — ehtiyot bo'lish uchun sabab.",
          ],
        },
        {
          h: "Bizda qanday",
          p: [
            "Bizda tur joylaydigan agentlik avval litsenziya yoki ro'yxatdan o'tganlik hujjatlarini yuklaydi, admin ularni ko'rib tasdiqlaydi. Platforma pul ushlamaydi: shartnoma va to'lov siz bilan agentlik o'rtasida. Shuning uchun yuqoridagi tekshiruvlar bizda ham foydali.",
          ],
        },
      ],
      cta: {
        title: "Tasdiqlangan agentliklar turlari",
        text: "Safarlar lentasida agentlik turlari «tasdiqlangan agentlik» belgisi bilan ko'rinadi.",
        label: "Safarlarni ko'rish",
      },
    },
    ru: {
      title: "Как проверить турфирму до оплаты",
      description:
        "Короткий чек-лист перед оплатой тура: регистрация фирмы, договор, условия возврата и платёжный документ.",
      lead: "Красивая реклама и совет знакомого блогера не доказывают, что фирма честная. Прежде чем платить всю сумму вперёд, проверьте пять вещей.",
      sections: [
        {
          h: "Почему это важно",
          p: [
            "Тур оплачивается заранее, а поездка начинается через недели или месяцы. Если за это время фирма закроется, вернуть деньги будет трудно.",
          ],
          facts: [
            {
              text: "Одна турфирма собрала деньги с более чем 30 клиентов и прекратила работу; возбуждено уголовное дело. Фирму рекламировали блогеры.",
              ...FRAUD,
            },
          ],
        },
        {
          h: "1. Зарегистрирована ли фирма",
          p: [
            "Спросите юридическое название и ИНН (СТИР), проверьте, что адрес офиса настоящий. Просьба перевести деньги на личную карту «для скорости» — тревожный признак.",
            "Если деятельность требует лицензии (например, умра), попросите номер лицензии. Честная фирма покажет его сама.",
          ],
          facts: [
            {
              text: "С 2024 года умра организуется по отдельной лицензии; в Самарканде выявлена фирма без лицензии, взявшая $5 000 с четырёх человек.",
              ...UMRAH,
            },
          ],
        },
        {
          h: "2. Есть ли договор",
          p: [
            "В письменном договоре должны быть указаны цена, даты, что входит и не входит, реквизиты фирмы. Устное обещание — не договор.",
          ],
        },
        {
          h: "3. Условия возврата",
          p: [
            "Спросите, сколько денег вернут и в какой срок, если поездка отменится или вы не сможете поехать. Это условие должно быть в договоре.",
          ],
        },
        {
          h: "4. Платёжный документ",
          p: [
            "За каждый платёж берите квитанцию или чек от имени фирмы. Не отдавайте наличные без документа.",
          ],
        },
        {
          h: "5. Отзывы реальных клиентов",
          p: [
            "Спрашивайте мнение людей, которые ездили с этой фирмой, а не рекламные посты. Слишком низкая цена и давление «не оплатите сегодня — мест не останется» — повод насторожиться.",
          ],
        },
        {
          h: "Как у нас",
          p: [
            "Агентство, которое размещает туры у нас, сначала загружает лицензию или документы о регистрации, администратор их проверяет и подтверждает. Платформа не держит деньги: договор и оплата — между вами и агентством. Поэтому проверки выше полезны и у нас.",
          ],
        },
      ],
      cta: {
        title: "Туры проверенных агентств",
        text: "В ленте поездок туры агентств отмечены как «проверенное агентство».",
        label: "Смотреть поездки",
      },
    },
    en: {
      title: "How to check a tour company before you pay",
      description:
        "A short checklist before paying for a tour: company registration, contract, refund terms and payment receipt.",
      lead: "Slick ads and a blogger's recommendation don't prove a company is honest. Before paying the full amount upfront, check five things.",
      sections: [
        {
          h: "Why it matters",
          p: [
            "Tours are paid in advance, while the trip starts weeks or months later. If the company closes in between, getting the money back is hard.",
          ],
          facts: [
            {
              text: "A tour company took money from more than 30 clients and stopped operating; a criminal case was opened. The company had been promoted by bloggers.",
              ...FRAUD,
            },
          ],
        },
        {
          h: "1. Is the company officially registered?",
          p: [
            "Ask for its legal name and tax ID (STIR/INN) and check that the office address is real. Being asked to pay to a personal card “to speed things up” is a warning sign.",
            "If the business needs a licence (umrah, for example), ask for the licence number. An honest company will show it.",
          ],
          facts: [
            {
              text: "Since 2024 umrah trips are organised under a separate licence; in Samarkand an unlicensed company was found to have taken $5,000 from four people.",
              ...UMRAH,
            },
          ],
        },
        {
          h: "2. Is there a contract?",
          p: [
            "A written contract should state the price, dates, what is and isn't included, and the company's details. A verbal promise is not a contract.",
          ],
        },
        {
          h: "3. Refund terms",
          p: [
            "Ask how much you get back, and how fast, if the trip is cancelled or you can't go. This should be written in the contract.",
          ],
        },
        {
          h: "4. Payment receipt",
          p: [
            "Get a receipt in the company's name for every payment. Don't hand over cash without a document.",
          ],
        },
        {
          h: "5. Real customers' opinions",
          p: [
            "Ask people who actually travelled with the company, not promotional posts. A price that is too low and pressure like “pay today or the seats are gone” are reasons to be careful.",
          ],
        },
        {
          h: "How it works here",
          p: [
            "An agency listing tours here first uploads its licence or registration documents, and an admin reviews and approves them. The platform never holds money: the contract and payment are between you and the agency. So the checks above are useful here too.",
          ],
        },
      ],
      cta: {
        title: "Tours from verified agencies",
        text: "In the trip feed, agency tours carry a “verified agency” label.",
        label: "Browse trips",
      },
    },
  },
};
