import type { Metadata } from 'next';
import Link from 'next/link';
import { InstallSteps } from '@/components/install-steps';

export const metadata: Metadata = {
  title: 'eSIM суулгах заавар — iPhone, Android',
  description:
    'Holbo eSIM-ийг iPhone болон Android утсанд хэрхэн суулгах, аялалдаа хэрхэн асаах алхамчилсан заавар.',
  alternates: { canonical: '/guide' },
};

const timeline = [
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
];

export default function GuidePage() {
  return (
    <article className="mx-auto max-w-3xl px-4 pb-16 pt-8 sm:px-8 sm:pt-14">
      <p className="eyebrow">СУУЛГАХ ЗААВАР</p>
      <h1 className="mt-2 text-3xl font-bold tracking-[-0.05em] sm:text-4xl">
        eSIM-ээ хэрхэн суулгах вэ?
      </h1>
      <p className="mt-3 text-base leading-7 text-muted">
        Ердөө 2-3 минут. Захиалгын хуудсандаа байгаа QR код эсвэл iPhone-ийн “нэг
        товшилтоор суулгах” товчийг ашиглаарай.
      </p>

      <ol className="mt-8 space-y-4">
        {timeline.map((item, index) => (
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
        <p className="font-bold text-ink">Интернет орохгүй байна уу?</p>
        <ul className="mt-2 space-y-1">
          <li>• Holbo eSIM-ийн “Data Roaming” асаалттай эсэхийг шалгаарай.</li>
          <li>• Мобайл дата Holbo eSIM дээр сонгогдсон эсэхийг шалгаарай.</li>
          <li>• Онгоцны горимыг 10 секунд асаагаад унтраагаарай.</li>
          <li>• APN тохиргоо шаардлагатай бол автоматаар тохирно; өөрчлөхгүй байгаарай.</li>
        </ul>
      </div>

      <Link href="/my-esim" className="btn-secondary mt-8 w-full">
        Миний eSIM — дата үлдэгдэл шалгах
      </Link>
    </article>
  );
}
