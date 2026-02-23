// components/BootsLogo.tsx
// Reusable "B." text mark — replaces all image-based logos

interface BootsLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  /** Use light variant on dark backgrounds */
  variant?: 'dark' | 'light';
}

const sizes = {
  sm: 'text-xl',
  md: 'text-2xl',
  lg: 'text-4xl',
  xl: 'text-5xl',
} as const;

export default function BootsLogo({ size = 'md', className = '', variant = 'dark' }: BootsLogoProps) {
  const textColor = variant === 'light' ? 'text-white' : 'text-[var(--navy)]';
  return (
    <span className={`${sizes[size]} font-extrabold tracking-tight select-none ${textColor} ${className}`}>
      B<span className="text-[var(--gold)]">.</span>
    </span>
  );
}

/** Small circular "B." avatar for chat contexts */
export function BootsAvatarMark({ size = 36 }: { size?: number }) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-full bg-[var(--navy)] text-white font-extrabold select-none shrink-0"
      style={{ width: size, height: size, fontSize: size * 0.45 }}
    >
      B<span className="text-[var(--gold)]">.</span>
    </span>
  );
}
