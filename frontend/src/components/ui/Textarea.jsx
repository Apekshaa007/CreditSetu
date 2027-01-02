export default function Textarea({
  id,
  label,
  error,
  helperText,
  required = false,
  rows = 3,
  className = '',
  ...props
}) {
  const errorId = error ? `${id}-error` : undefined;
  const helperId = helperText ? `${id}-helper` : undefined;
  const describedBy = [errorId, helperId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-[#242923]">
          {label}
          {required && (
            <span className="ml-1 text-[#C76D4B]" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <textarea
        id={id}
        rows={rows}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={`w-full rounded-lg border bg-white px-3 py-2.5 text-sm text-[#242923] placeholder:text-[#8A948C] transition-colors focus:outline-none focus:ring-2 ${
          error
            ? 'border-[#C76D4B] focus:border-[#A65536] focus:ring-[#C76D4B]/20'
            : 'border-[#D1D5C9] focus:border-[#28785B] focus:ring-[#28785B]/15'
        }`}
        {...props}
      />
      {helperText && !error && (
        <p id={helperId} className="mt-1 text-[11px] leading-snug text-[#68736B]">
          {helperText}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-xs font-medium text-[#A65536]">
          {error}
        </p>
      )}
    </div>
  );
}
