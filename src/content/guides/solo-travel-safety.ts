import type { Guide } from "./types";

const DOHA = { source: "Kun.uz", date: "2026-03-02" };
const UAE = { source: "Kun.uz", date: "2024-12-02" };

export const soloTravelSafety: Guide = {
  slug: "yolgiz-sayohat-xavfsizligi",
  published: "2026-12-16",
  updated: "2026-12-16",
  image: { file: "summit-group.jpg", width: 1200, height: 800 },
  ctaHref: "/how-it-works",
  links: ["/safety", "/faq", "/how-it-works"],
  destinations: ["GE", "TR", "KZ"],
  related: ["birinchi-marta-chet-elga", "sayohat-sherigi-bilan-kelishuv"],
  text: {
    uz: {
      title: "Yolg'iz sayohatda xavfsizlik: amaliy qoidalar",
      description:
        "Yolg'iz yoki notanish odamlar bilan safarga chiqishdan oldin va safar paytida xavfni kamaytiradigan oddiy qoidalar: tekshiruv, aloqa, pul va favqulodda reja.",
      lead: "Yolg'iz sayohat qilish — erkinlik. Lekin biror narsa bo'lsa, kimga aytishni oldindan bilib qo'yish kerak. Quyidagi qoidalar oddiy, ammo ishlaydi.",
      sections: [
        {
          h: "Ketishdan oldin",
          p: [
            "Rejangizni (reys, mehmonxona, sanalar) kamida bitta yaqin odamingiz bilsin. Pasport va muhim hujjatlarning nusxasini telefonda va alohida joyda saqlang.",
            "Borgan davlatingizning favqulodda raqamlarini va O'zbekiston elchixonasi kontaktini oldindan yozib qo'ying.",
          ],
        },
        {
          h: "Sherikni qanday tekshirish",
          p: [
            "Profildagi belgilarga qarang: Telegram, telefon va ID tasdig'i, «N/N safarga bordi». Guruh chatida avval umumiy savollar bering, shaxsiy ma'lumotni shoshilmay ulashing.",
            "Birinchi uchrashuvni jamoat joyida va kunduzi o'tkazing. Tanishuvga o'tib ketadigan suhbat — shikoyat qilish uchun sabab: bu qoidalarda taqiqlangan.",
          ],
        },
        {
          h: "Safar paytida",
          p: [
            "Kuniga bir marta yaqinlaringizga «hammasi joyida» deb xabar bering. Ilovamizda buni bir tugma bilan qilasiz, yaqinlar sahifasida esa belgi ko'rinadi.",
            "Xavf sezsangiz, avval mahalliy favqulodda xizmatga qo'ng'iroq qiling. Keyin SOS tugmasini 3 soniya bosib turing — joylashuvingiz guruhga va ishonchli odamlaringizga boradi.",
          ],
          list: [
            "Qimmat buyumlarni ko'z-ko'z qilmang, pulni ikki joyga bo'lib saqlang",
            "Telefon quvvati uchun powerbank oling",
            "Notanish odamga oldindan katta summa o'tkazmang",
          ],
        },
        {
          h: "Rejalar buzilsa",
          p: [
            "Reys bekor bo'lishi yoki chegarada qaytarilish ehtimoli bor. Qaytish yo'li, zaxira pul va aloqa rejasi bo'lsin.",
          ],
          facts: [
            {
              text: "2026-yil mart oyida umra safarlari to'xtatilgan va Dohada 48 nafar O'zbekiston fuqarosi qolib ketgan.",
              ...DOHA,
            },
            { text: "BAA bir reysdan 31 nafar erkakni orqaga qaytargan.", ...UAE },
          ],
        },
        {
          h: "Ayollar uchun",
          p: [
            "Faqat ayollar guruhiga faqat profilida ayol deb ko'rsatgan va telefoni tasdiqlangan foydalanuvchilar qo'shila oladi. Ota-onangiz xavotir olsa, yaqinlar sahifasi havolasini yuboring: ular kim bilan va qayerda ekaningizni ko'radi, boshqa a'zolarning profillari ko'rsatilmaydi.",
          ],
        },
      ],
      cta: {
        title: "Xavfsizlik funksiyalari qanday ishlaydi",
        text: "Tasdiq belgilari, faqat ayollar guruhi, yaqinlar sahifasi va SOS haqida batafsil.",
        label: "Qanday ishlaydi",
      },
    },
    ru: {
      title: "Безопасность в одиночном путешествии: практические правила",
      description:
        "Простые правила, которые снижают риск до и во время поездки в одиночку или с незнакомыми людьми: проверка, связь, деньги и план на экстренный случай.",
      lead: "Путешествовать одному — это свобода. Но заранее стоит знать, кому сообщить, если что-то случится. Правила простые, и они работают.",
      sections: [
        {
          h: "До поездки",
          p: [
            "Пусть хотя бы один близкий человек знает ваш план (рейс, гостиница, даты). Храните копии паспорта и важных документов в телефоне и отдельно.",
            "Заранее запишите экстренные номера страны поездки и контакты посольства Узбекистана.",
          ],
        },
        {
          h: "Как проверить попутчика",
          p: [
            "Смотрите на отметки в профиле: Telegram, телефон и ID, «N/N поездок состоялось». В групповом чате сначала задавайте общие вопросы, личными данными делитесь не спеша.",
            "Первую встречу назначайте в людном месте и днём. Разговор, который переходит в знакомство, — повод пожаловаться: это запрещено правилами.",
          ],
        },
        {
          h: "Во время поездки",
          p: [
            "Раз в день сообщайте близким, что всё в порядке. В нашем приложении это одна кнопка, а отметка видна на странице для близких.",
            "Если чувствуете опасность, сначала звоните в местную экстренную службу. Затем удерживайте кнопку SOS 3 секунды — ваше местоположение уйдёт группе и доверенным людям.",
          ],
          list: [
            "Не выставляйте ценности напоказ, держите деньги в двух местах",
            "Возьмите пауэрбанк",
            "Не переводите крупные суммы незнакомым людям заранее",
          ],
        },
        {
          h: "Если планы рушатся",
          p: [
            "Рейс могут отменить, на границе могут развернуть. Нужны путь назад, запасные деньги и план связи.",
          ],
          facts: [
            {
              text: "В марте 2026 года поездки на умру были приостановлены, и в Дохе застряли 48 граждан Узбекистана.",
              ...DOHA,
            },
            { text: "ОАЭ развернули обратно 31 мужчину с одного рейса.", ...UAE },
          ],
        },
        {
          h: "Для женщин",
          p: [
            "В женскую группу могут вступить только пользователи, указавшие в профиле женский пол и подтвердившие телефон. Если родители волнуются, отправьте им ссылку на страницу для близких: они увидят, с кем и где вы, а профили других участников не показываются.",
          ],
        },
      ],
      cta: {
        title: "Как работают функции безопасности",
        text: "Подробно об отметках проверки, женских группах, странице для близких и SOS.",
        label: "Как это работает",
      },
    },
    en: {
      title: "Staying safe when travelling solo: practical rules",
      description:
        "Simple rules that lower the risk before and during a trip alone or with people you don't know: checks, staying in touch, money and an emergency plan.",
      lead: "Travelling solo is freedom. But you should know in advance whom to tell if something happens. These rules are simple, and they work.",
      sections: [
        {
          h: "Before you go",
          p: [
            "Make sure at least one person close to you knows your plan (flight, hotel, dates). Keep copies of your passport and key documents on your phone and somewhere separate.",
            "Write down the emergency numbers of your destination and the contacts of the Uzbekistan embassy in advance.",
          ],
        },
        {
          h: "How to check a companion",
          p: [
            "Look at the profile badges: Telegram, phone and ID verification, “went on N of N trips”. Ask general questions in the group chat first and share personal details slowly.",
            "Meet for the first time in a public place during the day. A conversation that turns into dating is a reason to report: it is against the rules.",
          ],
        },
        {
          h: "During the trip",
          p: [
            "Tell your family once a day that you are fine. In our app it is one button, and the check-in shows on the family page.",
            "If you feel in danger, call the local emergency service first. Then hold the SOS button for 3 seconds — your location goes to your group and trusted people.",
          ],
          list: [
            "Don't show off valuables; keep money in two places",
            "Carry a power bank",
            "Don't send large sums to people you don't know in advance",
          ],
        },
        {
          h: "When plans fall apart",
          p: [
            "Flights get cancelled and people get turned back at borders. Have a way home, spare money and a plan for staying in touch.",
          ],
          facts: [
            {
              text: "In March 2026 umrah trips were suspended and 48 citizens of Uzbekistan were stranded in Doha.",
              ...DOHA,
            },
            { text: "The UAE sent 31 men back from a single flight.", ...UAE },
          ],
        },
        {
          h: "For women",
          p: [
            "Only users whose profile says female and whose phone is verified can join a women-only group. If your parents worry, send them the family page link: they see who you are with and where, and other members' profiles are not shown.",
          ],
        },
      ],
      cta: {
        title: "How the safety features work",
        text: "More on verification badges, women-only groups, the family page and SOS.",
        label: "How it works",
      },
    },
  },
};
