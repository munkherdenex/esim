import { CountryCard } from '@/components/country-card';
import { ShopHeader } from '@/components/shop-header';
import { SiteFooter } from '@/components/site-footer';
import { countries } from '@/lib/catalog';

const faqs = [
  {
    question: 'eSIM гэж юу вэ?',
    answer:
      'Утсанд суурилагдсан дижитал SIM карт. Биет карт солих шаардлагагүй, QR код уншуулж эсвэл кодоор хэдхэн минутад суулгана.',
  },
  {
    question: 'Миний утас eSIM дэмждэг эсэхийг яаж шалгах вэ?',
    answer:
      'iPhone: Тохиргоо → Ерөнхий → Тухай хэсэгт EID дугаар харагдвал дэмждэг. Android: *#06# залгаад EID гарч ирвэл дэмждэг. Мөн утас тань операторын түгжээгүй байх ёстой.',
  },
  {
    question: 'Хэзээ суулгах вэ?',
    answer:
      'Нислэгээс өмнө, Wi-Fi-тай газар суулгахыг зөвлөж байна. Очсон улсдаа газардсаны дараа eSIM-ээ үүрэн датад сонгож, дата роумингийг асаахад л болно.',
  },
  {
    question: 'Монгол дугаар маань ажиллах уу?',
    answer:
      'Тийм. Таны үндсэн SIM утсандаа хэвээр үлдэнэ. eSIM-ийг дата интернетэд ашиглана. Монгол SIM-ийнхээ дата роумингийг унтраавал илүү төлбөр гарахаас сэргийлнэ.',
  },
  {
    question: 'Хятадад Google, Facebook, Instagram ажиллах уу?',
    answer:
      'Энэ нь багцаас хамаарна. Эдгээр апп ашиглах боломжтой багцыг багцын карт дээр тусгайлан тэмдэглэсэн байгаа.',
  },
  {
    question: 'Худалдан авсны дараа eSIM-ээ хаанаас олох вэ?',
    answer:
      'Төлбөр баталгаажмагц QR код болон суулгах заавар таны хувийн захиалгын хуудсанд гарна. Тэр хуудасны холбоосыг заавал хадгалаарай.',
  },
];

const benefits = [
  {
    number: '01',
    title: 'Урьдчилан бэлдэнэ',
    description: 'Аяллынхаа улсыг сонгоод тохирох дата багцаа хараарай.',
  },
  {
    number: '02',
    title: 'QR-аар суулгана',
    description: 'Биет SIM карт солих шаардлагагүй.',
  },
  {
    number: '03',
    title: 'Газардмагц ашиглана',
    description: 'Төхөөрөмжөө дэмждэг эсэхийг эхлээд шалгаарай.',
  },
];

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#fbfcf8] text-[#173b33]">
      <ShopHeader />
      <section className="mx-auto max-w-6xl px-5 pb-16 pt-12 sm:px-8 sm:pb-24 sm:pt-20">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#dce8df] bg-white px-3.5 py-1.5 text-xs font-bold tracking-wide text-[#3c6854]">
            <span className="size-1.5 rounded-full bg-[#74a988]" />
            МОНГОЛ АЯЛАГЧДАД ЗОРИУЛАВ
          </span>
          <h1 className="mx-auto mt-6 max-w-3xl text-[40px] font-bold leading-[1.08] tracking-[-0.055em] sm:text-6xl">
            Аяллаа эхлүүл.
            <br className="hidden sm:block" /> Холбоотой бай.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-7 text-[#66776d] sm:text-lg sm:leading-8">
            Гадаадад датагаа санаа зоволгүй ашиглах eSIM багцаа сонгоорой.
            Урьдчилан суулгаад, очсон даруйдаа холбоотой байгаарай.
          </p>
        </div>

        <div className="mx-auto mt-12 max-w-4xl sm:mt-16">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8b9a8f]">
                ЭХЛЭХ УЛСАА СОНГООРОЙ
              </p>
              <h2 className="mt-1 text-xl font-bold tracking-[-0.03em] sm:text-2xl">
                Та хаашаа аялах гэж байна?
              </h2>
            </div>
            <span className="hidden pb-1 text-sm text-[#89978e] sm:block">
              Одоогоор 2 чиглэл
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
            {countries.map((country) => (
              <CountryCard key={country.code} country={country} />
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-[#e9ede6] bg-white">
        <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
          <div className="mb-8 max-w-lg">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#6b8c77]">
              ХЭРХЭН АШИГЛАХ ВЭ?
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-[-0.04em] sm:text-3xl">
              Аяллын интернетээ амархан бэлдээрэй
            </h2>
          </div>
          <div className="grid gap-7 sm:grid-cols-3 sm:gap-8">
            {benefits.map((benefit) => (
              <article key={benefit.number} className="flex gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#edf4ef] text-xs font-bold text-[#47705a]">
                  {benefit.number}
                </span>
                <div>
                  <h3 className="font-bold">{benefit.title}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-[#708077]">
                    {benefit.description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="mx-auto max-w-3xl scroll-mt-8 px-5 py-14 sm:px-8 sm:py-20">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#6b8c77]">
          ТҮГЭЭМЭЛ АСУУЛТ
        </p>
        <h2 className="mt-2 text-2xl font-bold tracking-[-0.04em] sm:text-3xl">
          Асуулт байна уу?
        </h2>
        <div className="mt-7 divide-y divide-[#e6ebe3] rounded-[24px] border border-[#e6ebe3] bg-white">
          {faqs.map((faq) => (
            <details key={faq.question} className="group px-5 py-1 sm:px-6">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-bold marker:hidden [&::-webkit-details-marker]:hidden">
                {faq.question}
                <span
                  aria-hidden="true"
                  className="grid size-7 shrink-0 place-items-center rounded-full bg-[#f2f6f0] text-[#47705a] transition group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="pb-5 text-sm leading-6 text-[#5c6e63]">{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
