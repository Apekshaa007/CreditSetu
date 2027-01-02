const BADGE_STYLES = {
  neutral: 'bg-[#F1EFE6] text-[#4E5951] border-[#DCE0D5]',
  success: 'bg-[#E6F0E8] text-[#173F35] border-[#C5DBC9]',
  warning: 'bg-[#F8ECE6] text-[#8E4326] border-[#E8C5B6]',
  danger: 'bg-[#FAEDED] text-[#8C2D2D] border-[#E8C1C1]',
  info: 'bg-[#EFEDF8] text-[#413E87] border-[#D3CFF0]',
  demo: 'bg-[#F3EFE8] text-[#6B5439] border-[#E0D6C5]',
};

export default function Badge({ children, variant = 'neutral', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium leading-4 tracking-[0.01em] ${BADGE_STYLES[variant] || BADGE_STYLES.neutral} ${className}`}
    >
      {children}
    </span>
  );
}
