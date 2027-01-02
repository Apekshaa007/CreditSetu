import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Modal({ open, onClose, title, description, children, footer }) {
  useEffect(() => {
    if (!open) return undefined;
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#173F35]/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-[#D1D5C9] bg-[#F8F7F1] shadow-[0_20px_48px_rgba(23,63,53,0.16)]">
        <div className="flex items-start justify-between gap-3 border-b border-[#E5E7DF] px-5 py-4">
          <div>
            <h3 id="modal-title" className="font-serif text-lg font-semibold text-[#173F35]">
              {title}
            </h3>
            {description && <p className="mt-0.5 text-xs text-[#68736B]">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-[#68736B] transition hover:bg-[#EDF3ED] hover:text-[#173F35]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 py-4 text-sm text-[#242923]">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-[#E5E7DF] bg-white/70 px-5 py-3 rounded-b-xl">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
