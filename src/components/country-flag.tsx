interface CountryFlagProps {
  code: 'CN' | 'KR';
  className?: string;
}

export function CountryFlag({ code, className = '' }: CountryFlagProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 60 40"
      className={`overflow-hidden rounded-md shadow-sm ${className}`}
    >
      {code === 'CN' ? (
        <>
          <rect width="60" height="40" fill="#DE2910" />
          <path
            d="m15 5 2.35 7.23h7.6l-6.15 4.47 2.35 7.23L15 19.46l-6.15 4.47 2.35-7.23-6.15-4.47h7.6L15 5Z"
            fill="#FFDE00"
          />
          <path
            d="m31 6 .9 2.7h2.85l-2.3 1.67.88 2.7L31 11.4l-2.32 1.67.88-2.7-2.3-1.67h2.85L31 6Zm8 6-.9 2.7h-2.85l2.3 1.67-.88 2.7L39 17.4l2.32 1.67-.88-2.7 2.3-1.67h-2.85L39 12Zm-1 11-1 2.7h-2.85l2.3 1.67-.88 2.7L38 28.4l2.32 1.67-.88-2.7 2.3-1.67h-2.85L38 23Zm-7 6-.9 2.7h-2.85l2.3 1.67-.88 2.7L31 34.4l2.32 1.67-.88-2.7 2.3-1.67h-2.85L31 29Z"
            fill="#FFDE00"
          />
        </>
      ) : (
        <>
          <rect width="60" height="40" fill="#fff" />
          {/* Taegeuk: red on top, blue below, tilted along the flag diagonal. */}
          <g transform="rotate(33.69 30 20)">
            <circle cx="30" cy="20" r="10" fill="#0047A0" />
            <path
              d="M20 20A10 10 0 0 1 40 20A5 5 0 0 0 30 20A5 5 0 0 1 20 20Z"
              fill="#CD2E3A"
            />
          </g>
          {/* Trigrams (official proportions for a 20-unit taegeuk). */}
          <KoreanTrigram x={14.75} y={9.83} angle={-56.31} bars={[1, 1, 1]} />
          <KoreanTrigram x={45.25} y={30.17} angle={-56.31} bars={[0, 0, 0]} />
          <KoreanTrigram x={45.25} y={9.83} angle={56.31} bars={[0, 1, 0]} />
          <KoreanTrigram x={14.75} y={30.17} angle={56.31} bars={[1, 0, 1]} />
        </>
      )}
    </svg>
  );
}

/** One trigram: `bars` lists solid (1) or broken (0) bars along its axis. */
function KoreanTrigram({
  x,
  y,
  angle,
  bars,
}: {
  x: number;
  y: number;
  angle: number;
  bars: [number, number, number];
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`} fill="#000">
      {bars.map((solid, index) => {
        const barY = (index - 1) * 2.5 - 0.833;
        return solid ? (
          <rect key={index} x={-5} y={barY} width={10} height={1.667} />
        ) : (
          <g key={index}>
            <rect x={-5} y={barY} width={4.583} height={1.667} />
            <rect x={0.417} y={barY} width={4.583} height={1.667} />
          </g>
        );
      })}
    </g>
  );
}
