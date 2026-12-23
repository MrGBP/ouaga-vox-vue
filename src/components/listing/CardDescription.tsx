import { useState } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogHeader, DialogDescription } from '@/components/ui/dialog';

export default function CardDescription({ description }: { description?: string | null }) {
  const [open, setOpen] = useState(false);
  const text = description?.trim();
  if (!text) return null;
  return (
    <div className="hidden lg:block my-2 text-xs leading-relaxed text-muted-foreground" onClick={e => e.stopPropagation()}>
      <p className="line-clamp-2">{text}</p>
      <button type="button" aria-label="Lire la description complète" onClick={() => setOpen(true)} className="mt-0.5 inline-flex items-center gap-1 rounded-sm text-[11px] font-medium text-primary/80 transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Lire la suite <span aria-hidden="true">›</span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto rounded-xl">
          <DialogHeader>
            <DialogTitle>Description du bien</DialogTitle>
            <DialogDescription className="whitespace-pre-line text-left text-sm leading-relaxed">{text}</DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    </div>
  );
}