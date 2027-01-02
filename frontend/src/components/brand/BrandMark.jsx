/**
 * CreditSetu geometric bridge emblem — symbolizes connecting Indian MSMEs
 * ("Setu" = bridge) to transparent, institution-grade financial intelligence.
 */
export default function BrandMark({
  inverted = false,
  showSubtitle = false,
  subtitle = 'MSME Financial Intelligence',
  size = 'md',
}) {
  const iconSize = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';
  const titleSize = size === 'sm' ? 'text-[17px]' : 'text-[19px]';

  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={`flex ${iconSize} shrink-0 items-center justify-center rounded-lg border ${
          inverted
            ? 'border-white/20 bg-white/10 text-[#F8F7F1]'
            : 'border-[#173F35] bg-[#173F35] text-[#F8F7F1]'
        }`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 28 28" className="h-5 w-5" fill="none">
          <path
            d="M4 20.5h20"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.55"
          />
          <path
            d="M5.5 20.5C6.8 12.8 10.1 9.5 14 9.5s7.2 3.3 8.5 11"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M14 6.5v14"
            stroke="#C76D4B"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="14" cy="6.2" r="1.8" fill="#C76D4B" />
        </svg>
      </span>
      <span className="leading-tight">
        <span
          className={`block font-serif ${titleSize} font-semibold tracking-tight ${
            inverted ? 'text-[#F8F7F1]' : 'text-[#173F35]'
          }`}
        >
          CreditSetu
        </span>
        {showSubtitle && (
          <span
            className={`block text-[10.5px] font-medium tracking-wide ${
              inverted ? 'text-[#DCE8DD]/80' : 'text-[#68736B]'
            }`}
          >
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
