import type { Metadata } from 'next';
import { MyEsimLookupForm } from '@/components/my-esim-lookup-form';

export const metadata: Metadata = {
  title: 'Миний eSIM — дата үлдэгдэл, цэнэглэх',
  description: 'Захиалгын дугаар, утасны дугаараа оруулаад eSIM-ийнхээ дата үлдэгдлийг шалгаж, нэмэлт дата цэнэглээрэй.',
  alternates: { canonical: '/my-esim' },
};

export default async function MyEsimLookupPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; expired?: string }>;
}) {
  const { code, expired } = await searchParams;
  return (
    <section className="mx-auto max-w-md px-4 pb-16 pt-8 sm:pt-14">
      <p className="eyebrow">МИНИЙ ESIM</p>
      <h1 className="mt-2 text-3xl font-bold tracking-[-0.05em]">Дата үлдэгдэл, цэнэглэх</h1>
      <p className="mt-3 text-sm leading-6 text-muted">
        Захиалгын дугаар (имэйл болон төлбөрийн хуудсанд байгаа) болон захиалахдаа
        оруулсан утасны дугаараа оруулна уу.
      </p>
      {expired && (
        <p className="mt-4 rounded-xl bg-warn px-4 py-3 text-sm text-warn-ink">
          Хандах хугацаа дууссан байна. Дахин нэвтэрнэ үү.
        </p>
      )}
      <div className="card mt-6 p-5 sm:p-6">
        <MyEsimLookupForm initialCode={typeof code === 'string' ? code.slice(0, 20) : ''} />
      </div>
    </section>
  );
}
