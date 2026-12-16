import type { Guide } from "./types";

export const companionAgreement: Guide = {
  slug: "sayohat-sherigi-bilan-kelishuv",
  published: "2026-12-16",
  updated: "2026-12-16",
  image: { file: "campfire.jpg", width: 1200, height: 675 },
  ctaHref: "bot",
  links: ["/how-it-works", "/faq", "/trips"],
  destinations: ["GE", "TR", "AE", "TH"],
  related: ["birinchi-marta-chet-elga", "yolgiz-sayohat-xavfsizligi"],
  text: {
    uz: {
      title: "Sayohat sherigi bilan nimalarni oldindan kelishib olish kerak",
      description:
        "Budjet, xona, xarajatni bo'lish, kun tartibi va «yoqmasa nima qilamiz» — sherik bilan safardan oldin gaplashib olish kerak bo'lgan savollar ro'yxati.",
      lead: "Sayohatdagi janjallarning ko'pi pul va kutilmalar tufayli chiqadi. Chipta olishdan oldin bir marta ochiq gaplashib olsangiz, safar ancha xotirjam o'tadi.",
      sections: [
        {
          h: "1. Budjet",
          p: [
            "Har biringiz kuniga taxminan qancha sarflashga tayyor ekaningizni ayting: joy, ovqat, ekskursiyalar. Biri tejamkor, biri qulay safar istasa, bu oldindan ma'lum bo'lsin.",
            "Ilovada safar budjeti va «haqiqiy narx» sahifasi oraliqni tushunishga yordam beradi.",
          ],
        },
        {
          h: "2. Xona",
          p: [
            "Bitta xonada turasizmi yoki alohida? Mehmonxona, hostel yoki kvartira? Xonani bo'lishish odatda xarajatni kamaytiradi, lekin buni faqat ikkala tomon rozi bo'lsa qiling.",
          ],
        },
        {
          h: "3. Xarajatni bo'lish",
          p: [
            "Umumiy xarajatlarni (taksi, kvartira, gid) kim to'laydi va qachon hisob-kitob qilasiz — oldindan kelishing. Har bir to'lovni darhol yozib boring.",
            "Safar xonasidagi «Xarajatlar» bo'limi kim kimga qancha qarzligini hisoblab beradi; har kim o'z to'lovini yozadi. Pulni ilova o'tkazmaydi — u faqat hisoblaydi.",
          ],
        },
        {
          h: "4. Kun tartibi",
          p: [
            "Erta turasizmi yoki kech? Muzeylar, tog' yoki xarid? Hammasini birga qilish shart emas: ba'zi kunlarni alohida o'tkazishni oldindan kelishib qo'yish ham normal.",
          ],
          list: [
            "Uyg'onish va yotish vaqti",
            "Majburiy joylar va ixtiyoriy joylar",
            "Alohida o'tkaziladigan vaqt",
          ],
        },
        {
          h: "5. Hujjat va chipta",
          p: [
            "Har kim chiptasini va sug'urtasini o'zi oladi. Guruhda chipta olish muddatini belgilash qulay: tashkilotchi sana qo'yadi, a'zolar «Oldim» deb belgilaydi.",
          ],
        },
        {
          h: "6. Yoqmasa nima qilamiz",
          p: [
            "Kelisha olmasangiz, qanday ajralishingizni oldindan ayting: alohida xona, alohida marshrut yoki erta qaytish. Agar kimdir qoidalarni buzsa yoki xavf tug'dirsa — shikoyat qiling va bloklang.",
          ],
        },
      ],
      cta: {
        title: "Budjeti va uslubi mos sherik toping",
        text: "Moslik sana, budjet va sayohat uslubini hisobga oladi va nega mos ekanini aytadi.",
        label: "Telegram'da sherik topish",
      },
    },
    ru: {
      title: "О чём договориться с попутчиком заранее",
      description:
        "Бюджет, номер, деление расходов, распорядок дня и «что делаем, если не сошлись» — список вопросов, которые стоит обсудить с попутчиком до поездки.",
      lead: "Большинство ссор в поездке — из-за денег и ожиданий. Один открытый разговор до покупки билетов делает поездку заметно спокойнее.",
      sections: [
        {
          h: "1. Бюджет",
          p: [
            "Скажите, сколько каждый готов тратить в день: жильё, еда, экскурсии. Если один хочет экономно, а другой — с комфортом, это лучше знать заранее.",
            "В приложении бюджет поездки и страница «Реальная цена» помогают понять диапазон.",
          ],
        },
        {
          h: "2. Номер",
          p: [
            "Живёте в одном номере или раздельно? Гостиница, хостел или квартира? Общий номер обычно снижает расходы, но соглашайтесь на него, только если оба не против.",
          ],
        },
        {
          h: "3. Деление расходов",
          p: [
            "Заранее договоритесь, кто платит общие расходы (такси, квартира, гид) и когда вы рассчитываетесь. Записывайте каждый платёж сразу.",
            "Раздел «Расходы» в комнате поездки считает, кто кому сколько должен; каждый записывает свои платежи. Деньги приложение не переводит — только считает.",
          ],
        },
        {
          h: "4. Распорядок дня",
          p: [
            "Рано встаёте или поздно? Музеи, горы или покупки? Всё делать вместе необязательно: договориться заранее о днях порознь — нормально.",
          ],
          list: ["Время подъёма и отбоя", "Обязательные и необязательные места", "Время порознь"],
        },
        {
          h: "5. Документы и билеты",
          p: [
            "Каждый покупает билет и страховку сам. В группе удобно назначить срок покупки билетов: организатор ставит дату, участники отмечают «Купил(а)».",
          ],
        },
        {
          h: "6. Что делаем, если не сошлись",
          p: [
            "Обсудите заранее, как вы разойдётесь, если не поладите: отдельный номер, свой маршрут или ранний вылет домой. Если кто-то нарушает правила или создаёт опасность — пожалуйтесь и заблокируйте.",
          ],
        },
      ],
      cta: {
        title: "Найдите попутчика с похожим бюджетом и стилем",
        text: "Подбор учитывает даты, бюджет и стиль путешествия и объясняет, почему вы подходите друг другу.",
        label: "Найти попутчика в Telegram",
      },
    },
    en: {
      title: "What to agree with a travel companion before you go",
      description:
        "Budget, room, splitting costs, daily rhythm and “what if we don't get along” — the questions to talk through with a companion before the trip.",
      lead: "Most arguments on the road are about money and expectations. One honest conversation before buying tickets makes the trip much calmer.",
      sections: [
        {
          h: "1. Budget",
          p: [
            "Say roughly how much each of you is ready to spend per day: accommodation, food, excursions. If one wants a budget trip and the other comfort, better to know early.",
            "In the app, the trip budget and the “Real price” page help you understand the range.",
          ],
        },
        {
          h: "2. Room",
          p: [
            "One room or separate rooms? Hotel, hostel or apartment? Sharing a room usually lowers costs, but only do it if both of you are comfortable.",
          ],
        },
        {
          h: "3. Splitting costs",
          p: [
            "Agree in advance who pays shared costs (taxis, apartment, guide) and when you settle up. Write down every payment straight away.",
            "The “Costs” section of the trip room works out who owes whom; everyone records their own payments. The app never moves money — it only calculates.",
          ],
        },
        {
          h: "4. Daily rhythm",
          p: [
            "Early riser or night owl? Museums, mountains or shopping? You don't have to do everything together: agreeing on some days apart is normal.",
          ],
          list: ["Wake-up and bedtime", "Must-see and optional places", "Time apart"],
        },
        {
          h: "5. Documents and tickets",
          p: [
            "Everyone buys their own ticket and insurance. In a group it helps to set a ticket deadline: the organiser picks a date and members mark “Got it”.",
          ],
        },
        {
          h: "6. What if we don't get along",
          p: [
            "Agree in advance how you would part ways: a separate room, your own route or flying home early. If someone breaks the rules or puts you at risk — report and block them.",
          ],
        },
      ],
      cta: {
        title: "Find a companion with a similar budget and style",
        text: "Matching looks at dates, budget and travel style and explains why you match.",
        label: "Find a companion in Telegram",
      },
    },
  },
};
