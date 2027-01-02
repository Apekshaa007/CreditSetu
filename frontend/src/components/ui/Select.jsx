export default function Select({
  id,
  label,
  options = [],
  placeholder = 'Select an option',
  error,
  helperText,
  required = false,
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
      <select
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={`w-full rounded-lg border bg-white px-3 py-2.5 text-sm text-[#242923] transition-colors focus:outline-none focus:ring-2 ${
          error
            ? 'border-[#C76D4B] focus:border-[#A65536] focus:ring-[#C76D4B]/20'
            : 'border-[#D1D5C9] focus:border-[#28785B] focus:ring-[#28785B]/15'
        } disabled:bg-[#F1EFE6] disabled:text-[#68736B]`}
        {...props}
      >
        <option value="">{placeholder}</option>
        {options.map((opt) => {
          const value = typeof opt === 'string' ? opt : opt.value;
          const text = typeof opt === 'string' ? opt : opt.label;
          return (
            <option key={value} value={value}>
              {text}
            </option>
          );
        })}
      </select>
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
