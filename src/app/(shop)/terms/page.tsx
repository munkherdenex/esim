import type { Metadata } from 'next';
import { SupportLine } from '@/components/shop-footer';

export const metadata: Metadata = {
  title: 'Үйлчилгээ ба буцаалтын нөхцөл',
  alternates: { canonical: '/terms' },
};

const sections = [
  {
    title: 'Үйлчилгээ',
    items: [
      'Holbo нь гадаадад мобайл дата ашиглах eSIM багц борлуулна. Дуудлага, SMS багцад ороогүй.',
      'Төлбөр баталгаажмагц eSIM-ийн QR код, идэвхжүүлэх код захиалгын хуудсанд гарна. И-мэйл оруулсан бол мөн илгээнэ.',
      'Хурд, хамрах хүрээ нь тухайн улсын түнш операторын сүлжээнээс хамаарна.',
    ],
  },
  {
    title: 'Буцаалтын нөхцөл',
    items: [
      'eSIM-ийг утсанд суулгасан (татаж авсан) бол буцаан олголт хийх боломжгүй.',
      'Төлбөр төлөгдсөн ч бидний талаас eSIM олгож чадаагүй тохиолдолд төлбөрийг бүрэн буцаана.',
      'Суулгаагүй eSIM-ийн буцаалтын хүсэлтийг захиалгын дугаартайгаа хамт бидэнд илгээнэ үү. Нөхцөл хангасан эсэхийг шалгаад шийдвэрлэнэ.',
      'Утас eSIM дэмжихгүй эсвэл операторын түгжээтэй байснаас үүдэн ашиглаж чадаагүй тохиолдолд буцаан олгохгүй тул худалдан авахаасаа өмнө заавал шалгаарай.',
    ],
  },
  {
    title: 'Хувийн мэдээлэл',
    items: [
      'Утасны дугаар, и-мэйлийг зөвхөн захиалгыг хүргэх, тусламж үзүүлэх зорилгоор ашиглана.',
      'Захиалгын холбоос нь нууц түлхүүр агуулдаг тул бусадтай хуваалцахгүй байна уу.',
    ],
  },
];

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 pb-16 pt-8 sm:px-8 sm:pt-14">
      <p className="eyebrow">НӨХЦӨЛ</p>
      <h1 className="mt-2 text-3xl font-bold tracking-[-0.05em] sm:text-4xl">
        Үйлчилгээ ба буцаалтын нөхцөл
      </h1>
      <div className="mt-8 space-y-8">
        {sections.map((section) => (
          <section key={section.title}>
            <h2 className="text-lg font-bold">{section.title}</h2>
            <ul className="mt-3 space-y-2 text-sm leading-6 text-ink-soft">
              {section.items.map((item) => (
                <li key={item} className="flex gap-2">
                  <span aria-hidden="true">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <SupportLine className="mt-10" />
    </article>
  );
}
