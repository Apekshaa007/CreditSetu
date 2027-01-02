export default function Card({
  title,
  subtitle,
  action,
  children,
  className = '',
  bodyClassName = '',
  tone = 'default',
}) {
  const toneClasses =
    tone === 'muted'
      ? 'border-[#E5E7DF] bg-[#F1EFE6]/70'
      : tone === 'sage'
        ? 'border-[#CEDCCB] bg-[#EDF3ED]'
        : 'border-[#E5E7DF] bg-white';

  return (
    <section
      className={`rounded-xl border shadow-[0_1px_2px_rgba(23,63,53,0.03)] ${toneClasses} ${className}`}
    >
      {(title || action) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5E7DF]/80 px-5 py-4">
          <div className="min-w-0">
            {title && (
              <h2 className="font-sans text-[15px] font-semibold tracking-[-0.01em] text-[#242923]">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="mt-0.5 text-xs leading-relaxed text-[#68736B]">{subtitle}</p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={`p-5 ${bodyClassName}`}>{children}</div>
    </section>
  );
}
