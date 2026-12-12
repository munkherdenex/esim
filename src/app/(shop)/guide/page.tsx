import type { Metadata } from 'next';
import Link from 'next/link';
import { InstallSteps } from '@/components/install-steps';
import { defineMessages } from '@/i18n/config';
import { getLocale } from '@/i18n/server';

const messages = defineMessages({
  mn: {
    metaTitle: 'eSIM суулгах заавар — iPhone, Android',
    metaDescription:
      'Holbo eSIM-ийг iPhone болон Android утсанд хэрхэн суулгах, аялалдаа хэрхэн асаах алхамчилсан заавар.',
    eyebrow: 'СУУЛГАХ ЗААВАР',
    title: 'eSIM-ээ хэрхэн суулгах вэ?',
    intro:
      'Ердөө 2-3 минут. Захиалгын хуудсандаа байгаа QR код эсвэл iPhone-ийн “нэг товшилтоор суулгах” товчийг ашиглаарай.',
    timeline: [
      {
        when: 'Аялахаас өмнө, гэртээ',
        what: 'Wi-Fi-д холбогдоод eSIM-ээ суулгана. Суулгахад интернет хэрэгтэй тул гадаадад очоод суулгах нь төвөгтэй.',
      },
      {
        when: 'Онгоцонд суухын өмнө',
        what: 'Үндсэн Монгол дугаарынхаа роумингийг унтраана — санамсаргүй роуминг төлбөрөөс сэргийлнэ.',
      },
      {
        when: 'Газардмагц',
        what: 'Holbo eSIM-ийг мобайл дата болгож, түүний “Data Roaming”-ийг асаана. Хэдэн минутын дотор сүлжээнд холбогдоно.',
      },
      {
        when: 'Дата дуусах дөхвөл',
        what: '“Миний eSIM” хэсгээс үлдэгдлээ шалгаад нэмэлт дата цэнэглэнэ.',
      },
    ],
    troubleTitle: 'Интернет орохгүй байна уу?',
    troubleTips: [
      'Holbo eSIM-ийн “Data Roaming” асаалттай эсэхийг шалгаарай.',
      'Мобайл дата Holbo eSIM дээр сонгогдсон эсэхийг шалгаарай.',
      'Онгоцны горимыг 10 секунд асаагаад унтраагаарай.',
      'APN тохиргоо шаардлагатай бол автоматаар тохирно; өөрчлөхгүй байгаарай.',
    ],
    myEsim: 'Миний eSIM — дата үлдэгдэл шалгах',
  },
  en: {
    metaTitle: 'eSIM install guide — iPhone, Android',
    metaDescription:
      'Step-by-step guide to installing your Holbo eSIM on an iPhone or Android phone and turning it on for your trip.',
    eyebrow: 'INSTALL GUIDE',
    title: 'How do I install my eSIM?',
    intro:
      'It only takes 2–3 minutes. Use the QR code on your order page or the “Install on iPhone in one tap” button.',
    timeline: [
      {
        when: 'At home, before you travel',
        what: 'Connect to Wi-Fi and install your eSIM. Installing needs an internet connection, so it is harder to do once you are abroad.',
      },
      {
        when: 'Before you board',
        what: 'Turn off roaming on your main Mongolian number to avoid unexpected roaming charges.',
      },
      {
        when: 'As soon as you land',
        what: 'Set the Holbo eSIM as your mobile data line and turn on its “Data Roaming”. It connects to the network within a few minutes.',
      },
      {
        when: 'When your data is running low',
        what: 'Check your balance under “My eSIM” and top up with extra data.',
      },
    ],
    troubleTitle: 'No internet?',
    troubleTips: [
      'Check that “Data Roaming” is turned on for the Holbo eSIM.',
      'Check that the Holbo eSIM is selected for mobile data.',
      'Turn Airplane Mode on for 10 seconds, then turn it off.',
      'If an APN setting is needed, it is configured automatically; don’t change it.',
    ],
    myEsim: 'My eSIM — check data balance',
  },
});

export async function generateMetadata(): Promise<Metadata> {
  const t = messages[await getLocale()];
  return {
    title: t.metaTitle,
    description: t.metaDescription,
    alternates: { canonical: '/guide' },
  };
}

export default async function GuidePage() {
  const t = messages[await getLocale()];
  return (
    <article className="mx-auto max-w-3xl px-4 pb-16 pt-8 sm:px-8 sm:pt-14">
      <p className="eyebrow">{t.eyebrow}</p>
      <h1 className="mt-2 text-3xl font-bold tracking-[-0.05em] sm:text-4xl">{t.title}</h1>
      <p className="mt-3 text-base leading-7 text-muted">{t.intro}</p>

      <ol className="mt-8 space-y-4">
        {t.timeline.map((item, index) => (
          <li key={item.when} className="flex gap-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-mint text-sm font-bold text-mint-ink">
              {index + 1}
            </span>
            <div>
              <p className="font-bold">{item.when}</p>
              <p className="mt-1 text-sm leading-6 text-muted">{item.what}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-10">
        <InstallSteps />
      </div>

      <div className="mt-6 rounded-2xl bg-field p-5 text-sm leading-6 text-ink-soft">
        <p className="font-bold text-ink">{t.troubleTitle}</p>
        <ul className="mt-2 space-y-1">
          {t.troubleTips.map((tip) => (
            <li key={tip}>• {tip}</li>
          ))}
        </ul>
      </div>

      <Link href="/my-esim" className="btn-secondary mt-8 w-full">
        {t.myEsim}
      </Link>
    </article>
  );
}
