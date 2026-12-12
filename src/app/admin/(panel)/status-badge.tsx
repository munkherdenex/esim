const styles: Record<string, string> = {
  PENDING_PAYMENT: 'bg-[#fff8ed] text-[#785e32]',
  PAID: 'bg-[#eaf2ff] text-[#2a4f8a]',
  PROVISIONING: 'bg-[#eaf2ff] text-[#2a4f8a]',
  DELIVERED: 'bg-[#eef7f0] text-[#326348]',
  FAILED: 'bg-[#fff0ed] text-[#a54232]',
  EXPIRED: 'bg-[#f1f1ef] text-[#76807a]',
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold tracking-wide ${styles[status] ?? ''}`}
    >
      {status}
    </span>
  );
}

export function formatDateTime(value: Date | null): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Ulaanbaatar',
  }).format(value);
}
