interface NumberedSectionProps {
  number: string;
  label: string;
  children: React.ReactNode;
  dark?: boolean;
}

export default function NumberedSection({ number, label, children, dark = true }: NumberedSectionProps) {
  return (
    <div className="mb-4">
      <div className="flex items-center gap-3 mb-6">
        <span className={`text-xs font-bold tracking-[3px] uppercase ${dark ? 'text-[var(--gold)]' : 'text-[var(--gold-dark)]'}`}>
          {number}
        </span>
        <div className={`flex-1 h-px ${dark ? 'bg-white/10' : 'bg-gray-200'}`} />
        <span className={`text-xs font-semibold tracking-[2px] uppercase ${dark ? 'text-white/30' : 'text-gray-400'}`}>
          {label}
        </span>
      </div>
      {children}
    </div>
  );
}
