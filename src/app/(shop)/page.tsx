import Link from 'next/link';
import { CountryCard } from '@/components/country-card';
import { countries } from '@/lib/catalog';
import { getStartingPrices } from '@/server/packages/get-active-packages';
import { defineMessages } from '@/i18n/config';
import { getLocale } from '@/i18n/server';

export const dynamic = 'force-dynamic';

const messages = defineMessages({
  mn: {
    badge: 'МОНГОЛ АЯЛАГЧДАД ЗОРИУЛАВ',
    heroLine1: 'Аяллаа эхлүүл.',
    heroLine2: 'Холбоотой бай.',
    heroText:
      'Роуминг төлбөргүйгээр гадаадад интернет ашиглах eSIM. QPay-ээр төлөөд, QR кодоо шууд аваарай.',
    countriesEyebrow: 'ЭХЛЭХ УЛСАА СОНГООРОЙ',
    countriesTitle: 'Та хаашаа аялах гэж байна?',
    compatibilityPrompt: 'Утас тань eSIM дэмждэг эсэхийг мэдэхгүй байна уу?',
    compatibilityLink: 'Энд шалгаарай',
    stepsEyebrow: 'ХЭРХЭН АШИГЛАХ ВЭ?',
    stepsTitle: 'Гурван алхам, хэдхэн минут',
    steps: [
      {
        number: '01',
        title: 'Утсаа шалгана',
        description: 'Таны утас eSIM дэмждэг эсэхийг 1 минутад шалгаарай.',
      },
      {
        number: '02',
        title: 'Багцаа QPay-ээр авна',
        description: 'Аялах улс, дата багцаа сонгоод банкны аппаараа төлнө.',
      },
      {
        number: '03',
        title: 'QR-аар суулгана',
        description: 'Нислэгээс өмнө гэртээ суулгаад, газардмагц интернеттэй.',
      },
    ],
    faqEyebrow: 'ТҮГЭЭМЭЛ АСУУЛТ',
    faqTitle: 'Асуулт байна уу?',
    faqs: [
      {
        question: 'eSIM гэж юу вэ?',
        answer:
          'Утсанд суурилагдсан дижитал SIM. Биет карт солих шаардлагагүй, QR код уншуулаад суулгана. Таны үндсэн Монгол дугаар хэвээр үлдэнэ.',
      },
      {
        question: 'Хэзээ суулгах вэ?',
        answer:
          'Аялахаас өмнө, Wi-Fi-д холбогдсон үедээ гэртээ суулгаарай. Багцын хугацаа суулгасан эсвэл тухайн улсад сүлжээнд холбогдсон үеэс тоологдох нь багцаас хамаарна — багц бүр дээр бичсэн байгаа.',
      },
      {
        question: 'Хятадад Google, Facebook, Instagram ажиллах уу?',
        answer:
          'Зарим багц ажилладаг. Дэмждэг багцыг багцын карт дээр тусгайлан тэмдэглэсэн байгаа.',
      },
      {
        question: 'Дуудлага, SMS орох уу?',
        answer:
          'Эдгээр багц зөвхөн мобайл дата олгоно. Дуудлагад WhatsApp, Messenger, WeChat зэрэг апп ашиглаарай.',
      },
      {
        question: 'Дата дуусвал яах вэ?',
        answer:
          '“Миний eSIM” хэсгээс үлдэгдлээ шалгаад, шинэ eSIM суулгалгүйгээр нэмэлт дата цэнэглэж болно.',
      },
    ],
  },
  en: {
    badge: 'MADE FOR MONGOLIAN TRAVELLERS',
    heroLine1: 'Start your trip.',
    heroLine2: 'Stay connected.',
    heroText:
      'An eSIM for using the internet abroad without roaming charges. Pay with QPay and get your QR code instantly.',
    countriesEyebrow: 'CHOOSE YOUR DESTINATION',
    countriesTitle: 'Where are you travelling?',
    compatibilityPrompt: 'Not sure if your phone supports eSIM?',
    compatibilityLink: 'Check here',
    stepsEyebrow: 'HOW IT WORKS',
    stepsTitle: 'Three steps, a few minutes',
    steps: [
      {
        number: '01',
        title: 'Check your phone',
        description: 'Find out in a minute whether your phone supports eSIM.',
      },
      {
        number: '02',
        title: 'Buy a package with QPay',
        description: 'Pick your destination and data package, then pay in your banking app.',
      },
      {
        number: '03',
        title: 'Install with a QR code',
        description: 'Install it at home before your flight and be online as soon as you land.',
      },
    ],
    faqEyebrow: 'FAQ',
    faqTitle: 'Have a question?',
    faqs: [
      {
        question: 'What is an eSIM?',
        answer:
          'A digital SIM built into your phone. No physical card to swap: just scan a QR code to install it. Your regular Mongolian number stays as it is.',
      },
      {
        question: 'When should I install it?',
        answer:
          'Install it at home before you travel, while connected to Wi-Fi. Depending on the package, validity starts either when you install it or when you connect to a network at your destination. Each package shows which.',
      },
      {
        question: 'Do Google, Facebook and Instagram work in China?',
        answer:
          'With some packages, yes. Packages that support them are clearly marked on the package card.',
      },
      {
        question: 'Are calls and SMS included?',
        answer:
          'These packages include mobile data only. For calls, use apps such as WhatsApp, Messenger or WeChat.',
      },
      {
        question: 'What if I run out of data?',
        answer:
          'Check your balance in “My eSIM” and top up with extra data without installing a new eSIM.',
      },
    ],
  },
});

export default async function HomePage() {
  const [startingPrices, locale] = await Promise.all([getStartingPrices(), getLocale()]);
  const t = messages[locale];

  return (
    <>
      <section className="mx-auto max-w-6xl px-4 pb-14 pt-10 sm:px-8 sm:pb-24 sm:pt-20">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#dce8df] bg-white px-3.5 py-1.5 text-xs font-bold tracking-wide text-[#3c6854]">
            <span className="size-1.5 rounded-full bg-[#74a988]" />
            {t.badge}
          </span>
          <h1 className="mx-auto mt-6 max-w-3xl text-[38px] font-bold leading-[1.08] tracking-[-0.055em] sm:text-6xl">
            {t.heroLine1}
            <br className="hidden sm:block" /> {t.heroLine2}
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-7 text-[#66776d] sm:text-lg sm:leading-8">
            {t.heroText}
          </p>
        </div>

        <div className="mx-auto mt-10 max-w-4xl sm:mt-16">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow text-faint">{t.countriesEyebrow}</p>
              <h2 className="mt-1 text-xl font-bold tracking-[-0.03em] sm:text-2xl">
                {t.countriesTitle}
              </h2>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
            {countries.map((country) => (
              <CountryCard
                key={country.code}
                country={country}
                startingPriceMnt={startingPrices[country.code]}
              />
            ))}
          </div>
          <p className="mt-5 text-center text-sm text-muted">
            {t.compatibilityPrompt}{' '}
            <Link href="/compatibility" className="font-semibold text-ink underline">
              {t.compatibilityLink}
            </Link>
          </p>
        </div>
      </section>

      <section className="border-y border-[#e9ede6] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-8 sm:py-16">
          <div className="mb-8 max-w-lg">
            <p className="eyebrow">{t.stepsEyebrow}</p>
            <h2 className="mt-2 text-2xl font-bold tracking-[-0.04em] sm:text-3xl">
              {t.stepsTitle}
            </h2>
          </div>
          <div className="grid gap-7 sm:grid-cols-3 sm:gap-8">
            {t.steps.map((step) => (
              <article key={step.number} className="flex gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#edf4ef] text-xs font-bold text-[#47705a]">
                  {step.number}
                </span>
                <div>
                  <h3 className="font-bold">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-[#708077]">{step.description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 py-12 sm:px-8 sm:py-16">
        <p className="eyebrow">{t.faqEyebrow}</p>
        <h2 className="mt-2 text-2xl font-bold tracking-[-0.04em] sm:text-3xl">
          {t.faqTitle}
        </h2>
        <div className="mt-6 divide-y divide-line rounded-3xl border border-line bg-white">
          {t.faqs.map((faq) => (
            <details key={faq.question} className="group px-5 py-2">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-1 font-semibold">
                {faq.question}
                <span aria-hidden="true" className="text-xl text-faint transition group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mb-2 text-sm leading-6 text-muted">{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
