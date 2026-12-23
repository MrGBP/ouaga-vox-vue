import { MessageCircle } from 'lucide-react';
import { useSiteInfo, whatsappUrl } from '@/lib/siteContent';

/** « Écrire sur WhatsApp » vers le numéro unique du support. */
export default function WhatsAppButton({ text = 'Bonjour SapSapHouse,', label = 'Écrire sur WhatsApp', className = '' }: { text?: string; label?: string; className?: string }) {
  const { data: info } = useSiteInfo();
  const url = whatsappUrl(info?.whatsapp ?? '', text);
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer"
      className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-5 text-sm font-semibold text-white transition-transform active:scale-[0.98] ${className}`}>
      <MessageCircle className="h-4 w-4" /> {label}
    </a>
  );
}
