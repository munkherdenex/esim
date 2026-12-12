import type { Metadata } from 'next';
import { SupportLine } from '@/components/shop-footer';
import { defineMessages } from '@/i18n/config';
import { getLocale } from '@/i18n/server';

const messages = defineMessages({
  mn: {
    title: 'Үйлчилгээ ба буцаалтын нөхцөл',
    eyebrow: 'НӨХЦӨЛ',
    sections: [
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
    ],
  },
  en: {
    title: 'Terms of service & refund policy',
    eyebrow: 'TERMS',
    sections: [
      {
        title: 'Service',
        items: [
          'Holbo sells eSIM packages for using mobile data abroad. Calls and SMS are not included in the packages.',
          'Once payment is confirmed, the eSIM QR code and activation code appear on the order page. If you entered an email address, they are also sent by email.',
          'Speed and coverage depend on the network of our partner operator in the destination country.',
        ],
      },
      {
        title: 'Refund policy',
        items: [
          'Once the eSIM has been installed (downloaded) on a phone, it cannot be refunded.',
          'If payment was made but we were unable to issue the eSIM on our side, the payment will be refunded in full.',
          'To request a refund for an eSIM that has not been installed, please send us the request together with your order number. We will check whether the conditions are met and decide.',
          'No refund is given if you could not use the eSIM because your phone does not support eSIM or is carrier-locked, so be sure to check before you buy.',
        ],
      },
      {
        title: 'Personal information',
        items: [
          'Your phone number and email address are used only to deliver your order and provide support.',
          'Your order link contains a secret key, so please do not share it with others.',
        ],
      },
    ],
  },
});

export async function generateMetadata(): Promise<Metadata> {
  const t = messages[await getLocale()];
  return {
    title: t.title,
    alternates: { canonical: '/terms' },
  };
}

export default async function TermsPage() {
  const t = messages[await getLocale()];
  return (
    <article className="mx-auto max-w-3xl px-4 pb-16 pt-8 sm:px-8 sm:pt-14">
      <p className="eyebrow">{t.eyebrow}</p>
      <h1 className="mt-2 text-3xl font-bold tracking-[-0.05em] sm:text-4xl">{t.title}</h1>
      <div className="mt-8 space-y-8">
        {t.sections.map((section) => (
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
