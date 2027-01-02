import { Loader2 } from 'lucide-react';

const VARIANT_CLASSES = {
  primary:
    'bg-[#173F35] text-[#F8F7F1] border border-[#173F35] hover:bg-[#113028] focus-visible:outline-[#173F35]',
  secondary:
    'bg-[#28785B] text-white border border-[#28785B] hover:bg-[#206249] focus-visible:outline-[#173F35]',
  terracotta:
    'bg-[#C76D4B] text-white border border-[#C76D4B] hover:bg-[#A65536] focus-visible:outline-[#A65536]',
  outline:
    'border border-[#D1D5C9] bg-white text-[#242923] hover:bg-[#F1EFE6] hover:border-[#BFC6B6] focus-visible:outline-[#173F35]',
  danger:
    'bg-[#9E3535] text-white border border-[#9E3535] hover:bg-[#822B2B] focus-visible:outline-[#9E3535]',
  ghost:
    'border border-transparent text-[#4E5951] hover:bg-[#EDF3ED] hover:text-[#173F35] focus-visible:outline-[#173F35]',
};

const SIZE_CLASSES = {
  sm: 'min-h-[34px] px-3 py-1.5 text-xs',
  md: 'min-h-[40px] px-4 py-2 text-sm',
  lg: 'min-h-[46px] px-6 py-2.5 text-sm',
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-55 ${VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary} ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
