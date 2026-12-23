import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { formatRef } from '@/lib/pricing';

interface Props {
  refCode?: string | null;
  /** Prefix the reference with « Référence du bien : ». */
  withLabel?: boolean;
  className?: string;
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const el = document.createElement('textarea');
    el.value = text; el.style.position = 'fixed'; el.style.opacity = '0';
    document.body.appendChild(el); el.select();
    const ok = document.execCommand('copy');
    el.remove();
    if (!ok) throw new Error('copy failed');
  }
}

/** Short listing reference with a one-tap copy control. Safe inside another button. */
export default function RefBadge({ refCode, withLabel, className = 'text-[11px] font-semibold text-primary' }: Props) {
  const [copied, setCopied] = useState(false);
  if (!refCode) return null;
  const ref = formatRef(refCode);
  const copy = async (e: React.SyntheticEvent) => {
    e.preventDefault(); e.stopPropagation();
    try {
      await copyText(ref);
      setCopied(true); toast.success(`Référence ${ref} copiée`);
      window.setTimeout(() => setCopied(false), 1500);
    } catch { toast.error('Copie impossible. Sélectionnez la référence pour la copier.'); }
  };
  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      <span className="select-all">{withLabel ? `Référence du bien : ${ref}` : ref}</span>
      <span
        role="button" tabIndex={0} aria-label={`Copier la référence ${ref}`} title="Copier la référence"
        onClick={copy}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') void copy(e); }}
        className="inline-flex items-center justify-center w-5 h-5 rounded cursor-pointer opacity-70 hover:opacity-100 hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
      >
        {copied ? <Check size={12} /> : <Copy size={12} />}
      </span>
    </span>
  );
}
