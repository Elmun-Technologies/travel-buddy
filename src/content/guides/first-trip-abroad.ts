import type { Guide } from "./types";

const TURKEY = { source: "Daryo", date: "2024-03-28" };
const UAE = { source: "Kun.uz", date: "2024-12-02" };
const TRIPS = { source: "stat.uz, Kun.uz", date: "2026-01-22" };
const TICKET = { source: "Aviasales, Spot.uz", date: "2026-10-28" };
const RULES = { source: "Kun.uz", date: "2025-02-17" };
const US_VISA = { source: "Kun.uz", date: "2025-06-25" };

export const firstTripAbroad: Guide = {
  slug: "birinchi-marta-chet-elga",
  published: "2026-12-16",
  updated: "2026-12-16",
  image: { file: "kazbek.jpg", width: 1200, height: 768 },
  ctaHref: "bot",
  links: ["/visa", "/faq", "/how-it-works"],
  destinations: ["GE", "TR", "KZ", "AE"],
  related: ["yolgiz-sayohat-xavfsizligi", "sayohat-sherigi-bilan-kelishuv"],
  text: {
    uz: {
      title: "Birinchi marta chet elga: tayyorgarlik qadamlari",
      description:
        "Chet elga birinchi safar oldidan nimani tekshirish kerak: pasport, viza, chipta, pul, sug'urta, chegara savollari va yaqinlaringiz bilan aloqa.",
      lead: "Birinchi safarda eng ko'p muammo yo'lda emas, tayyorgarlikda chiqadi. Quyidagi qadamlarni ketishdan 2–4 hafta oldin bir-bir belgilab chiqing.",
      sections: [
        {
          h: "1. Pasport va viza",
          p: [
            "Pasportingiz muddatini tekshiring: ko'p davlatlar pasportda safardan keyin ham ma'lum muddat qolishini talab qiladi. Aniq talab har davlatda boshqacha.",
            "Viza kerakmi, qancha kungacha qolish mumkin va qaysi hujjatlar so'raladi — viza sahifamizda O'zbekiston pasporti uchun yozilgan, har bir ma'lumot yonida tekshirilgan sana bor. Ketishdan oldin elchixona saytida yana bir bor tekshiring.",
          ],
          facts: [
            {
              text: "Viza qoidalari o'zgarib turadi: Turkiyaga kirish qoidasi o'zgargani haqida xabar berilgan.",
              ...RULES,
            },
            {
              text: "AQSh B1/B2 vizasi bo'yicha O'zbekiston fuqarolariga rad etish ulushi 2024 moliya yilida 64,41% bo'lgan.",
              ...US_VISA,
            },
          ],
        },
        {
          h: "2. Chegarada beriladigan savollar",
          p: [
            "Chegarada sizdan safar maqsadi, qayerda turishingiz va qaytish chiptangiz so'ralishi mumkin. Mehmonxona broni, qaytish chiptasi va yetarli pul borligini ko'rsata oladigan bo'ling.",
            "Hujjatlarning qog'oz yoki telefondagi nusxasini oling, javoblaringiz hujjatlarga mos bo'lsin.",
          ],
          list: [
            "Qaytish chiptasi",
            "Turar joy broni yoki taklifnoma",
            "Safar davomiyligiga yetadigan pul yoki karta",
            "Sug'urta polisi (agar talab qilinsa yoki o'zingiz olgan bo'lsangiz)",
          ],
          facts: [
            {
              text: "2024-yil boshidagi ikki oyda Turkiya 163 nafar O'zbekiston fuqarosini mamlakatga kiritmagan.",
              ...TURKEY,
            },
            { text: "BAA bir reysdan 31 nafar erkakni orqaga qaytargan.", ...UAE },
          ],
        },
        {
          h: "3. Chipta",
          p: [
            "Sanalarda moslashuvchan bo'lsangiz, arzonroq reys topish osonroq. Sherik izlayotganda ham «±3 kun» kabi oraliq qo'ysangiz, mos odam topilish ehtimoli oshadi.",
          ],
          facts: [
            {
              text: "O'zbekistondan bir tomonlama aviachipta o'rtacha taxminan $300 turadi; chipta odatda jo'nashdan taxminan 12 kun oldin olinadi.",
              ...TICKET,
            },
          ],
        },
        {
          h: "4. Pul va aloqa",
          p: [
            "Ikki xil to'lov usulini oling (masalan, karta va oz miqdorda naqd pul), bankingizdan kartaning chet elda ishlashini so'rang.",
            "Borgan davlatingizda internet qanday bo'lishini oldindan hal qiling: aloqasiz qolish birinchi safarda eng ko'p tashvish tug'diradi.",
          ],
        },
        {
          h: "5. Yaqinlaringiz bilan reja",
          p: [
            "Kimdir sizning reja, mehmonxona va reys ma'lumotingizni bilib tursin. Ilovamizdagi yaqinlar sahifasi orqali ota-onangiz safar rejasini va «Hammasi joyida» belgilaringizni ko'radi, SOS bosilsa xabar oladi.",
          ],
          facts: [
            {
              text: "2025-yilda O'zbekistondan chet elga 7,6 mln safar qilingan, bu oldingi yilga nisbatan 22% ko'p.",
              ...TRIPS,
            },
          ],
        },
        {
          h: "6. Yolg'iz emas, guruh bilan",
          p: [
            "Birinchi safarni tajribali tashkilotchi yoki kichik guruh bilan qilish ko'p narsani osonlashtiradi: reja, xona va taksi xarajati bo'linadi, savol tug'ilsa so'raydigan odam bor.",
          ],
        },
      ],
      cta: {
        title: "Birinchi safaringizga sherik toping",
        text: "Yo'nalish va oyni yozing — sizga mos guruhlarni ko'rsatamiz.",
        label: "Telegram'da sherik topish",
      },
    },
    ru: {
      title: "Первая поездка за границу: как подготовиться",
      description:
        "Что проверить перед первой поездкой за границу: паспорт, виза, билет, деньги, страховка, вопросы на границе и связь с близкими.",
      lead: "В первой поездке больше всего проблем возникает не в дороге, а при подготовке. Пройдитесь по этим шагам за 2–4 недели до вылета.",
      sections: [
        {
          h: "1. Паспорт и виза",
          p: [
            "Проверьте срок действия паспорта: многие страны требуют, чтобы после поездки паспорт был действителен ещё какое-то время. Точное требование у каждой страны своё.",
            "Нужна ли виза, сколько дней можно находиться и какие документы просят — всё это есть на нашей странице виз для паспорта Узбекистана, у каждой записи указана дата проверки. Перед поездкой ещё раз проверьте на сайте посольства.",
          ],
          facts: [
            { text: "Визовые правила меняются: сообщалось об изменении правил въезда в Турцию.", ...RULES },
            {
              text: "Доля отказов гражданам Узбекистана по визе США B1/B2 в 2024 финансовом году составила 64,41%.",
              ...US_VISA,
            },
          ],
        },
        {
          h: "2. Вопросы на границе",
          p: [
            "На границе могут спросить цель поездки, где вы будете жить и есть ли обратный билет. Будьте готовы показать бронь жилья, обратный билет и достаточную сумму денег.",
            "Сохраните копии документов на бумаге или в телефоне, ответы должны совпадать с документами.",
          ],
          list: [
            "Обратный билет",
            "Бронь жилья или приглашение",
            "Деньги или карта на весь срок поездки",
            "Страховой полис (если требуется или если вы его оформили)",
          ],
          facts: [
            {
              text: "За первые два месяца 2024 года Турция не впустила 163 гражданина Узбекистана.",
              ...TURKEY,
            },
            { text: "ОАЭ развернули обратно 31 мужчину с одного рейса.", ...UAE },
          ],
        },
        {
          h: "3. Билет",
          p: [
            "Если даты гибкие, дешёвый рейс найти проще. При поиске попутчиков интервал вроде «±3 дня» тоже повышает шансы найти подходящего человека.",
          ],
          facts: [
            {
              text: "Билет в одну сторону из Узбекистана в среднем стоит около $300; обычно его покупают примерно за 12 дней до вылета.",
              ...TICKET,
            },
          ],
        },
        {
          h: "4. Деньги и связь",
          p: [
            "Возьмите два способа оплаты (например, карту и немного наличных) и уточните в банке, работает ли карта за границей.",
            "Заранее решите вопрос с интернетом в стране поездки: остаться без связи — самый частый повод для тревоги в первой поездке.",
          ],
        },
        {
          h: "5. План для близких",
          p: [
            "Пусть кто-то знает ваш план, гостиницу и рейс. Через страницу для близких в нашем приложении родители видят план поездки и ваши отметки «Всё в порядке», а при нажатии SOS получают сообщение.",
          ],
          facts: [
            {
              text: "В 2025 году из Узбекистана совершено 7,6 млн зарубежных поездок — на 22% больше, чем годом ранее.",
              ...TRIPS,
            },
          ],
        },
        {
          h: "6. Не в одиночку, а с группой",
          p: [
            "Первую поездку проще совершить с опытным организатором или небольшой группой: план, номер и такси делятся, и есть у кого спросить.",
          ],
        },
      ],
      cta: {
        title: "Найдите попутчика для первой поездки",
        text: "Напишите направление и месяц — покажем подходящие группы.",
        label: "Найти попутчика в Telegram",
      },
    },
    en: {
      title: "Your first trip abroad: how to prepare",
      description:
        "What to check before your first trip abroad: passport, visa, tickets, money, insurance, border questions and staying in touch with family.",
      lead: "On a first trip most problems come from preparation, not the road. Work through these steps 2–4 weeks before you fly.",
      sections: [
        {
          h: "1. Passport and visa",
          p: [
            "Check your passport's expiry date: many countries require it to stay valid for some time after your trip. The exact rule differs by country.",
            "Whether you need a visa, how long you can stay and which documents are asked for are on our visa page for Uzbekistan passport holders, each entry with the date it was checked. Check the embassy website again before you go.",
          ],
          facts: [
            { text: "Visa rules change: a change to Turkey's entry rules was reported.", ...RULES },
            {
              text: "The US B1/B2 visa refusal rate for citizens of Uzbekistan was 64.41% in fiscal year 2024.",
              ...US_VISA,
            },
          ],
        },
        {
          h: "2. Questions at the border",
          p: [
            "Border officers may ask why you are travelling, where you will stay and whether you have a return ticket. Be ready to show your booking, return ticket and enough money.",
            "Keep copies of your documents on paper or on your phone, and make sure your answers match them.",
          ],
          list: [
            "Return ticket",
            "Accommodation booking or invitation",
            "Money or a card for the whole stay",
            "Insurance policy (if required or if you bought one)",
          ],
          facts: [
            {
              text: "In the first two months of 2024, Turkey refused entry to 163 citizens of Uzbekistan.",
              ...TURKEY,
            },
            { text: "The UAE sent 31 men back from a single flight.", ...UAE },
          ],
        },
        {
          h: "3. Tickets",
          p: [
            "Flexible dates make a cheaper flight easier to find. When looking for companions, a range like “±3 days” also raises the chance of a match.",
          ],
          facts: [
            {
              text: "A one-way ticket from Uzbekistan costs about $300 on average; tickets are usually bought about 12 days before departure.",
              ...TICKET,
            },
          ],
        },
        {
          h: "4. Money and connectivity",
          p: [
            "Take two ways to pay (for example a card and a little cash) and ask your bank whether the card works abroad.",
            "Sort out mobile internet for your destination in advance: being offline is the most common worry on a first trip.",
          ],
        },
        {
          h: "5. A plan your family knows",
          p: [
            "Make sure someone knows your plan, hotel and flight. With the family page in our app, your parents see the trip plan and your “All good” check-ins, and get a message if you press SOS.",
          ],
          facts: [
            {
              text: "In 2025, people from Uzbekistan made 7.6 million trips abroad, 22% more than the year before.",
              ...TRIPS,
            },
          ],
        },
        {
          h: "6. With a group, not alone",
          p: [
            "A first trip is easier with an experienced organiser or a small group: the plan, the room and taxis are shared, and there is someone to ask.",
          ],
        },
      ],
      cta: {
        title: "Find a companion for your first trip",
        text: "Tell us the destination and month — we'll show matching groups.",
        label: "Find a companion in Telegram",
      },
    },
  },
};
