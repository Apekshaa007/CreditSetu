import { AlertCircle, Inbox, Loader2 } from 'lucide-react';

export function EmptyState({
  icon: Icon = Inbox,
  illustration = null,
  illustrationAlt = '',
  title,
  description,
  action,
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D1D5C9] bg-[#F8F7F1] px-6 py-9 text-center">
      {illustration ? (
        <div className="illustration-frame mb-3 h-28 w-36 overflow-hidden rounded-lg">
          <img
            src={illustration}
            alt={illustrationAlt}
            className="h-full w-full object-contain"
          />
        </div>
      ) : (
        <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#DCE8DD] bg-[#EDF3ED] text-[#173F35]">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      )}
      <h3 className="mt-3 font-serif text-lg font-medium text-[#173F35]">{title}</h3>
      {description && (
        <p className="mt-1 max-w-md text-xs leading-relaxed text-[#68736B]">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LoadingState({ message = 'Loading data...' }) {
  return (
    <div className="flex items-center justify-center gap-2.5 rounded-xl border border-[#E5E7DF] bg-white px-6 py-9 text-sm text-[#68736B]">
      <Loader2 className="h-4 w-4 animate-spin text-[#28785B]" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

export function ErrorBanner({ title = 'Something went wrong', message, onRetry }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#E5C1C1] bg-[#FAEDED] px-4 py-3 text-sm text-[#7A2323]"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#9E3535]" aria-hidden="true" />
        <div>
          <p className="font-semibold">{title}</p>
          <p className="mt-0.5 text-xs text-[#8C2D2D]">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg border border-[#E2B5B5] bg-white px-3 py-1 text-xs font-medium text-[#8C2D2D] transition hover:bg-[#F5E0E0]"
        >
          Retry
        </button>
      )}
    </div>
  );
}
