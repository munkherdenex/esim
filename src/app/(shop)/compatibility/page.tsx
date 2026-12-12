import type { Metadata } from 'next';
import Link from 'next/link';
import { defineMessages } from '@/i18n/config';
import { getLocale } from '@/i18n/server';

const messages = defineMessages({
  mn: {
    metaTitle: 'Утас eSIM дэмждэг эсэхийг шалгах',
    metaDescription:
      'Таны утас eSIM дэмждэг эсэхийг 1 минутад шалгаарай: *#06# залгаад EID дугаар гарч байгаа эсэхийг харна. iPhone, Samsung, Google Pixel загварын жагсаалт.',
    eyebrow: 'ТӨХӨӨРӨМЖ ШАЛГАХ',
    title: 'Таны утас eSIM дэмждэг үү?',
    intro: 'Худалдан авахаасаа өмнө заавал шалгаарай — суулгасан eSIM-ийг буцаах боломжгүй.',
    easiestEyebrow: 'ХАМГИЙН ХЯЛБАР АРГА',
    dialBefore: 'Утаснаасаа',
    dialAfter: 'залга',
    eidBefore: 'Дэлгэц дээр',
    eidAfter:
      'гэсэн 32 оронтой дугаар гарч байвал таны утас eSIM дэмждэг. Зөвхөн IMEI гарч байвал дэмждэггүй.',
    iphoneTitle: 'iPhone дээр',
    iphoneBefore: 'Тохиргоо → Ерөнхий → Тухай хэсэгт',
    iphoneMiddle: 'харагдаж байвал, эсвэл Тохиргоо → Үүрэн холбоо хэсэгт',
    iphoneAfter: 'гэсэн сонголт байвал дэмждэг.',
    androidTitle: 'Android дээр',
    androidBefore: 'Тохиргоо → Холболт → SIM менежер хэсэгт',
    androidAfter: 'гэсэн сонголт байвал дэмждэг.',
    addEsim: '“eSIM нэмэх”',
    lockTitle: 'Операторын түгжээг шалгаарай',
    lockText:
      'Гадаадын операторын гэрээгээр авсан утас “carrier locked” байвал өөр eSIM ажиллахгүй. Тохиргоо → Ерөнхий → Тухай → “Carrier Lock” хэсэгт “No SIM restrictions” гэж байх ёстой (iPhone).',
    modelsTitle: 'eSIM дэмждэг түгээмэл загварууд',
    brands: [
      {
        name: 'iPhone',
        models:
          'iPhone XR, XS, XS Max болон түүнээс хойших бүх загвар (11, 12, 13, 14, 15, 16, SE 2020 ба түүнээс хойш).',
        caveat:
          'Эх газрын Хятадад худалдаалсан iPhone (хоёр биет SIM-тэй) eSIM дэмждэггүй. Хонконг, Макаод худалдаалсан зарим загвар мөн адил.',
      },
      {
        name: 'Samsung',
        models:
          'Galaxy S20 болон түүнээс хойших S цуврал, Note 20, Z Fold, Z Flip цуврал. Зарим шинэ A цуврал (A54, A55 гэх мэт).',
        caveat: 'Ихэнх A цуврал болон зарим бүс нутагт зориулсан загвар eSIM дэмждэггүй.',
      },
      {
        name: 'Google Pixel',
        models: 'Pixel 3 болон түүнээс хойших загварууд (Pixel 4, 5, 6, 7, 8, 9 цуврал).',
        caveat: 'Япон, Австралид худалдаалсан Pixel 3 eSIM дэмждэггүй.',
      },
      {
        name: 'Бусад',
        models:
          'Huawei P40, Mate 40 Pro; Xiaomi 12T Pro, 13, 14; OPPO Find X3 Pro, X5; Motorola Razr зэрэг зарим загвар.',
        caveat: 'Хятад зах зээлд зориулсан Android утаснуудын ихэнх нь eSIM дэмждэггүй.',
      },
    ],
    listNote: 'Жагсаалт бүрэн биш. Эргэлзэж байвал *#06# аргаар шалгах нь хамгийн найдвартай.',
    choosePackage: 'Багц сонгох',
    installGuide: 'Суулгах заавар',
  },
  en: {
    metaTitle: 'Check if your phone supports eSIM',
    metaDescription:
      'Check in a minute whether your phone supports eSIM: dial *#06# and see if an EID number appears. Includes a list of iPhone, Samsung and Google Pixel models.',
    eyebrow: 'CHECK YOUR DEVICE',
    title: 'Does your phone support eSIM?',
    intro: 'Always check before you buy: an installed eSIM cannot be refunded.',
    easiestEyebrow: 'THE EASIEST WAY',
    dialBefore: 'Dial',
    dialAfter: 'on your phone',
    eidBefore: 'If a 32-digit',
    eidAfter:
      'number appears on screen, your phone supports eSIM. If only an IMEI appears, it does not.',
    iphoneTitle: 'On iPhone',
    iphoneBefore: 'It is supported if you see an',
    iphoneMiddle: 'under Settings → General → About, or an',
    iphoneAfter: 'option under Settings → Mobile Data.',
    androidTitle: 'On Android',
    androidBefore: 'It is supported if there is an',
    androidAfter: 'option under Settings → Connections → SIM manager.',
    addEsim: '“Add eSIM”',
    lockTitle: 'Check for a carrier lock',
    lockText:
      'If your phone was bought on a contract with a foreign carrier and is “carrier locked”, other eSIMs will not work. On iPhone, Settings → General → About → “Carrier Lock” should say “No SIM restrictions”.',
    modelsTitle: 'Popular models that support eSIM',
    brands: [
      {
        name: 'iPhone',
        models:
          'iPhone XR, XS, XS Max and all later models (11, 12, 13, 14, 15, 16, SE 2020 and later).',
        caveat:
          'iPhones sold in mainland China (with two physical SIM slots) do not support eSIM. The same goes for some models sold in Hong Kong and Macau.',
      },
      {
        name: 'Samsung',
        models:
          'Galaxy S20 and later S series, Note 20, Z Fold and Z Flip series. Some newer A series models (A54, A55, etc.).',
        caveat: 'Most A series models and some region-specific models do not support eSIM.',
      },
      {
        name: 'Google Pixel',
        models: 'Pixel 3 and later models (Pixel 4, 5, 6, 7, 8, 9 series).',
        caveat: 'Pixel 3 phones sold in Japan and Australia do not support eSIM.',
      },
      {
        name: 'Other brands',
        models:
          'Some models such as Huawei P40, Mate 40 Pro; Xiaomi 12T Pro, 13, 14; OPPO Find X3 Pro, X5; Motorola Razr.',
        caveat: 'Most Android phones made for the Chinese market do not support eSIM.',
      },
    ],
    listNote: 'This list is not complete. If in doubt, dialling *#06# is the most reliable check.',
    choosePackage: 'Choose a package',
    installGuide: 'Install guide',
  },
});

export async function generateMetadata(): Promise<Metadata> {
  const t = messages[await getLocale()];
  return {
    title: t.metaTitle,
    description: t.metaDescription,
    alternates: { canonical: '/compatibility' },
  };
}

export default async function CompatibilityPage() {
  const t = messages[await getLocale()];
  return (
    <article className="mx-auto max-w-3xl px-4 pb-16 pt-8 sm:px-8 sm:pt-14">
      <p className="eyebrow">{t.eyebrow}</p>
      <h1 className="mt-2 text-3xl font-bold tracking-[-0.05em] sm:text-4xl">
        {t.title}
      </h1>
      <p className="mt-3 text-base leading-7 text-muted">
        {t.intro}
      </p>

      <div className="mt-8 rounded-3xl bg-ink p-6 text-white sm:p-8">
        <p className="text-sm font-bold text-[#a9d2bb]">{t.easiestEyebrow}</p>
        <p className="mt-2 text-2xl font-bold tracking-tight">
          {t.dialBefore} <span className="font-mono">*#06#</span> {t.dialAfter}
        </p>
        <p className="mt-3 text-sm leading-6 text-white/80">
          {t.eidBefore} <strong className="text-white">EID</strong> {t.eidAfter}
        </p>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="card p-5">
          <h2 className="font-bold">{t.iphoneTitle}</h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            {t.iphoneBefore} <strong>EID</strong> {t.iphoneMiddle}{' '}
            <strong>{t.addEsim}</strong> {t.iphoneAfter}
          </p>
        </div>
        <div className="card p-5">
          <h2 className="font-bold">{t.androidTitle}</h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            {t.androidBefore} <strong>{t.addEsim}</strong> {t.androidAfter}
          </p>
        </div>
      </div>

      <div className="mt-6 rounded-2xl bg-warn p-5 text-sm leading-6 text-warn-ink">
        <p className="font-bold">{t.lockTitle}</p>
        <p className="mt-1">
          {t.lockText}
        </p>
      </div>

      <h2 className="mt-10 text-xl font-bold tracking-tight">{t.modelsTitle}</h2>
      <div className="mt-4 divide-y divide-line rounded-3xl border border-line bg-white">
        {t.brands.map((brand) => (
          <div key={brand.name} className="p-5">
            <h3 className="font-bold">{brand.name}</h3>
            <p className="mt-1 text-sm leading-6 text-ink-soft">{brand.models}</p>
            <p className="mt-1 text-xs leading-5 text-faint">{brand.caveat}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs leading-5 text-faint">
        {t.listNote}
      </p>

      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        <Link href="/" className="btn-primary flex-1">
          {t.choosePackage}
        </Link>
        <Link href="/guide" className="btn-secondary flex-1">
          {t.installGuide}
        </Link>
      </div>
    </article>
  );
}
