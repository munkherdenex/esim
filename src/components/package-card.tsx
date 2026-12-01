import Link from 'next/link';
import { formatDataGb, formatPriceMnt } from '@/lib/catalog';

interface PackageCardProps {
  packageId: string;
  dataGb: number;
  validityDays: number;
  priceMnt: number;
  supportsChinaSocialApps: boolean;
  supportsTopUp: boolean;
  validityStartsOnInstall: boolean;
  networkSpeed: string | null;
  bestValue: boolean;
}

export function validityStartText(startsOnInstall: boolean): string {
  return startsOnInstall
    ? 'Хугацаа суулгасан өдрөөс тоологдоно'
    : 'Хугацаа тухайн улсад сүлжээнд холбогдсоноос тоологдоно';
}

export function PackageCard({
  packageId,
  dataGb,
  validityDays,
  priceMnt,
  supportsChinaSocialApps,
  supportsTopUp,
  validityStartsOnInstall,
  networkSpeed,
  bestValue,
}: PackageCardProps) {
  return (
    <article
      className={`relative flex h-full flex-col rounded-3xl border bg-white p-5 shadow-[0_8px_30px_-25px_rgba(21,54,44,0.4)] sm:p-6 ${
        bestValue ? 'border-[#8ab7a3] ring-1 ring-[#8ab7a3]' : 'border-[#e8ece5]'
      }`}
    >
      {bestValue && (
        <span className="absolute -top-3 left-5 rounded-full bg-ink px-3 py-1 text-[11px] font-bold tracking-wide text-white">
          ХАМГИЙН ХЭМНЭЛТТЭЙ
        </span>
      )}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-muted">Аяллын дата</p>
          <p className="mt-2 text-[32px] font-bold leading-none tracking-[-0.05em]">
            {formatDataGb(dataGb)}
          </p>
        </div>
        <span className="rounded-xl bg-[#f2f6f0] px-3 py-2 text-sm font-semibold text-[#456056]">
          {validityDays} хоног
        </span>
      </div>
      <ul className="mt-4 space-y-1.5 text-xs leading-5 text-muted">
        {networkSpeed && <li>• Сүлжээ: {networkSpeed}</li>}
        <li>• {validityStartText(validityStartsOnInstall)}</li>
        {supportsTopUp && <li>• Дата дуусвал цэнэглэх боломжтой</li>}
      </ul>
      <div className="my-5 h-px bg-[#edf0eb]" />
      <div className="mt-auto">
        <p className="text-[26px] font-bold tracking-[-0.04em]">{formatPriceMnt(priceMnt)}</p>
        {supportsChinaSocialApps && (
          <p className="mt-3 rounded-xl bg-mint px-3 py-2 text-xs font-medium leading-5 text-mint-ink">
            Google, Facebook, Instagram ажиллана
          </p>
        )}
        <Link
          href={`/checkout?packageId=${encodeURIComponent(packageId)}`}
          className="btn-primary mt-4 w-full"
        >
          Багц сонгох
        </Link>
      </div>
    </article>
  );
}
