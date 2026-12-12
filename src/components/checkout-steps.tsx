const steps = ['Мэдээлэл', 'Төлбөр', 'eSIM'];

/** `current` is 1-based; steps before it are shown as done. */
export function CheckoutSteps({ current }: { current: 1 | 2 | 3 | 4 }) {
  return (
    <ol aria-label="Захиалгын алхам" className="flex items-center gap-2 text-xs font-semibold sm:gap-3 sm:text-sm">
      {steps.map((label, index) => {
        const step = index + 1;
        const done = step < current;
        const active = step === current;
        return (
          <li key={label} className="flex items-center gap-2 sm:gap-3" aria-current={active ? 'step' : undefined}>
            <span
              className={`grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold transition ${
                done
                  ? 'bg-[#173b33] text-white'
                  : active
                    ? 'bg-[#ef8b57] text-white'
                    : 'bg-[#e8ede6] text-[#829087]'
              }`}
            >
              {done ? '✓' : step}
            </span>
            <span className={`whitespace-nowrap ${active || done ? 'text-[#173b33]' : 'text-[#9aa79e]'}`}>{label}</span>
            {step < steps.length && <span aria-hidden="true" className="h-px w-4 bg-[#dce4db] sm:w-8" />}
          </li>
        );
      })}
    </ol>
  );
}
