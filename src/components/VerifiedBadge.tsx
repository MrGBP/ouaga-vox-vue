import { ShieldCheck } from 'lucide-react';

/** Tout bien public a été vérifié par l'équipe avant sa mise en ligne. */
export default function VerifiedBadge({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold leading-none ${className}`}>
      <ShieldCheck className="h-3 w-3" /> Vérifié
    </span>
  );
}
