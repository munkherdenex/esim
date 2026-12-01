import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="mx-auto max-w-md px-4 py-20 text-center">
      <p className="eyebrow">404</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">Хуудас олдсонгүй</h1>
      <p className="mt-3 text-sm leading-6 text-muted">
        Холбоос буруу эсвэл хугацаа нь дууссан байж магадгүй. Захиалгаа хайж байгаа бол
        “Миний eSIM” хэсгийг ашиглаарай.
      </p>
      <div className="mt-6 flex flex-col gap-3">
        <Link href="/" className="btn-primary">
          Нүүр хуудас
        </Link>
        <Link href="/my-esim" className="btn-secondary">
          Миний eSIM
        </Link>
      </div>
    </section>
  );
}
