import Link from 'next/link';

export default function RootNotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-4 text-center">
      <p className="eyebrow">404</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">Хуудас олдсонгүй</h1>
      <Link href="/" className="btn-primary mt-6">
        Нүүр хуудас
      </Link>
    </main>
  );
}
