import Link from 'next/link';

export function ShopHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-[#e6e9e2] bg-canvas/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:h-18 sm:px-8">
        <Link href="/" aria-label="Holbo нүүр хуудас" className="inline-flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-[#143b32] text-lg font-bold text-white">
            h
          </span>
          <span className="text-[21px] font-bold tracking-[-0.06em] text-ink">
            holbo<span className="text-accent">.</span>
          </span>
        </Link>
        <nav aria-label="Үндсэн цэс" className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/guide"
            className="hidden rounded-full px-3 py-2 text-sm font-semibold text-ink-soft transition hover:text-ink sm:inline-flex"
          >
            Суулгах заавар
          </Link>
          <Link
            href="/compatibility"
            className="hidden rounded-full px-3 py-2 text-sm font-semibold text-ink-soft transition hover:text-ink md:inline-flex"
          >
            Утас шалгах
          </Link>
          <Link
            href="/my-esim"
            className="rounded-full border border-[#dfe5dc] px-4 py-2 text-sm font-semibold text-ink-soft transition hover:border-ink hover:text-ink"
          >
            Миний eSIM
          </Link>
        </nav>
      </div>
    </header>
  );
}
