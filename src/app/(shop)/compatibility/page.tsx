import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Утас eSIM дэмждэг эсэхийг шалгах',
  description:
    'Таны утас eSIM дэмждэг эсэхийг 1 минутад шалгаарай: *#06# залгаад EID дугаар гарч байгаа эсэхийг харна. iPhone, Samsung, Google Pixel загварын жагсаалт.',
  alternates: { canonical: '/compatibility' },
};

const brands = [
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
];

export default function CompatibilityPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 pb-16 pt-8 sm:px-8 sm:pt-14">
      <p className="eyebrow">ТӨХӨӨРӨМЖ ШАЛГАХ</p>
      <h1 className="mt-2 text-3xl font-bold tracking-[-0.05em] sm:text-4xl">
        Таны утас eSIM дэмждэг үү?
      </h1>
      <p className="mt-3 text-base leading-7 text-muted">
        Худалдан авахаасаа өмнө заавал шалгаарай — суулгасан eSIM-ийг буцаах боломжгүй.
      </p>

      <div className="mt-8 rounded-3xl bg-ink p-6 text-white sm:p-8">
        <p className="text-sm font-bold text-[#a9d2bb]">ХАМГИЙН ХЯЛБАР АРГА</p>
        <p className="mt-2 text-2xl font-bold tracking-tight">
          Утаснаасаа <span className="font-mono">*#06#</span> залга
        </p>
        <p className="mt-3 text-sm leading-6 text-white/80">
          Дэлгэц дээр <strong className="text-white">EID</strong> гэсэн 32 оронтой дугаар
          гарч байвал таны утас eSIM дэмждэг. Зөвхөн IMEI гарч байвал дэмждэггүй.
        </p>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="card p-5">
          <h2 className="font-bold">iPhone дээр</h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            Тохиргоо → Ерөнхий → Тухай хэсэгт <strong>EID</strong> харагдаж байвал, эсвэл
            Тохиргоо → Үүрэн холбоо хэсэгт <strong>“eSIM нэмэх”</strong> гэсэн сонголт
            байвал дэмждэг.
          </p>
        </div>
        <div className="card p-5">
          <h2 className="font-bold">Android дээр</h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            Тохиргоо → Холболт → SIM менежер хэсэгт <strong>“eSIM нэмэх”</strong> гэсэн
            сонголт байвал дэмждэг.
          </p>
        </div>
      </div>

      <div className="mt-6 rounded-2xl bg-warn p-5 text-sm leading-6 text-warn-ink">
        <p className="font-bold">Операторын түгжээг шалгаарай</p>
        <p className="mt-1">
          Гадаадын операторын гэрээгээр авсан утас “carrier locked” байвал өөр eSIM
          ажиллахгүй. Тохиргоо → Ерөнхий → Тухай → “Carrier Lock” хэсэгт “No SIM
          restrictions” гэж байх ёстой (iPhone).
        </p>
      </div>

      <h2 className="mt-10 text-xl font-bold tracking-tight">eSIM дэмждэг түгээмэл загварууд</h2>
      <div className="mt-4 divide-y divide-line rounded-3xl border border-line bg-white">
        {brands.map((brand) => (
          <div key={brand.name} className="p-5">
            <h3 className="font-bold">{brand.name}</h3>
            <p className="mt-1 text-sm leading-6 text-ink-soft">{brand.models}</p>
            <p className="mt-1 text-xs leading-5 text-faint">{brand.caveat}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs leading-5 text-faint">
        Жагсаалт бүрэн биш. Эргэлзэж байвал *#06# аргаар шалгах нь хамгийн найдвартай.
      </p>

      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        <Link href="/" className="btn-primary flex-1">
          Багц сонгох
        </Link>
        <Link href="/guide" className="btn-secondary flex-1">
          Суулгах заавар
        </Link>
      </div>
    </article>
  );
}
