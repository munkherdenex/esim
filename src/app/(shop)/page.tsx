import Link from 'next/link';
import { CountryCard } from '@/components/country-card';
import { countries } from '@/lib/catalog';
import { getStartingPrices } from '@/server/packages/get-active-packages';

export const dynamic = 'force-dynamic';

const steps = [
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
];

const faqs = [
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
];

export default async function HomePage() {
  const startingPrices = await getStartingPrices();

  return (
    <>
      <section className="mx-auto max-w-6xl px-4 pb-14 pt-10 sm:px-8 sm:pb-24 sm:pt-20">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#dce8df] bg-white px-3.5 py-1.5 text-xs font-bold tracking-wide text-[#3c6854]">
            <span className="size-1.5 rounded-full bg-[#74a988]" />
            МОНГОЛ АЯЛАГЧДАД ЗОРИУЛАВ
          </span>
          <h1 className="mx-auto mt-6 max-w-3xl text-[38px] font-bold leading-[1.08] tracking-[-0.055em] sm:text-6xl">
            Аяллаа эхлүүл.
            <br className="hidden sm:block" /> Холбоотой бай.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-7 text-[#66776d] sm:text-lg sm:leading-8">
            Роуминг төлбөргүйгээр гадаадад интернет ашиглах eSIM. QPay-ээр
            төлөөд, QR кодоо шууд аваарай.
          </p>
        </div>

        <div className="mx-auto mt-10 max-w-4xl sm:mt-16">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow text-faint">ЭХЛЭХ УЛСАА СОНГООРОЙ</p>
              <h2 className="mt-1 text-xl font-bold tracking-[-0.03em] sm:text-2xl">
                Та хаашаа аялах гэж байна?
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
            Утас тань eSIM дэмждэг эсэхийг мэдэхгүй байна уу?{' '}
            <Link href="/compatibility" className="font-semibold text-ink underline">
              Энд шалгаарай
            </Link>
          </p>
        </div>
      </section>

      <section className="border-y border-[#e9ede6] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-8 sm:py-16">
          <div className="mb-8 max-w-lg">
            <p className="eyebrow">ХЭРХЭН АШИГЛАХ ВЭ?</p>
            <h2 className="mt-2 text-2xl font-bold tracking-[-0.04em] sm:text-3xl">
              Гурван алхам, хэдхэн минут
            </h2>
          </div>
          <div className="grid gap-7 sm:grid-cols-3 sm:gap-8">
            {steps.map((step) => (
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
        <p className="eyebrow">ТҮГЭЭМЭЛ АСУУЛТ</p>
        <h2 className="mt-2 text-2xl font-bold tracking-[-0.04em] sm:text-3xl">
          Асуулт байна уу?
        </h2>
        <div className="mt-6 divide-y divide-line rounded-3xl border border-line bg-white">
          {faqs.map((faq) => (
            <details key={faq.question} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                {faq.question}
                <span aria-hidden="true" className="text-xl text-faint transition group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-2 text-sm leading-6 text-muted">{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
