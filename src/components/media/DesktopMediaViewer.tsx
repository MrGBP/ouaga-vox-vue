import { useCallback, useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import useEmblaCarousel from 'embla-carousel-react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { LightboxItem } from './MediaLightbox';

interface Props {
  items: LightboxItem[];
  index: number;
  title: string;
  onClose: () => void;
}

/** Desktop-only fullscreen gallery; native video controls remain available. */
export default function DesktopMediaViewer({ items, index, title, onClose }: Props) {
  const [viewport, carousel] = useEmblaCarousel({ loop: items.length > 1, startIndex: index });
  const [selected, setSelected] = useState(index);
  const videos = useRef(new Map<number, HTMLVideoElement>());
  const syncSelection = useCallback(() => {
    if (carousel) setSelected(carousel.selectedScrollSnap());
  }, [carousel]);

  useEffect(() => {
    if (!carousel) return;
    carousel.on('select', syncSelection);
    carousel.on('reInit', syncSelection);
    return () => {
      carousel.off('select', syncSelection);
      carousel.off('reInit', syncSelection);
    };
  }, [carousel, syncSelection]);

  useEffect(() => {
    videos.current.forEach((video, i) => {
      if (i === selected) void video.play().catch(() => {});
      else video.pause();
    });
  }, [selected]);

  const controls = 'rounded-full bg-background/20 text-background backdrop-blur-md hover:bg-background/30 hover:text-background shadow-none';

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[10000] bg-foreground" />
        <Dialog.Content
          className="fixed inset-0 z-[10001] h-[100dvh] w-screen overflow-hidden outline-none"
          aria-describedby={undefined}
          onKeyDown={(event) => {
            if (event.target instanceof HTMLVideoElement) return;
            if (event.key === 'ArrowLeft') { event.preventDefault(); carousel?.scrollPrev(); }
            if (event.key === 'ArrowRight') { event.preventDefault(); carousel?.scrollNext(); }
          }}
        >
          <Dialog.Title className="sr-only">Photos et vidéos de {title}</Dialog.Title>
          <div ref={viewport} className="h-full w-full overflow-hidden">
            <div className="flex h-full touch-pan-y">
              {items.map((item, i) => (
                <div key={`${item.url}-${i}`} className="relative h-full min-w-0 flex-[0_0_100%]">
                  {item.type === 'video' ? (
                    <video
                      ref={(element) => {
                        if (element) videos.current.set(i, element);
                        else videos.current.delete(i);
                      }}
                      src={item.url}
                      className="h-full w-full object-contain"
                      controls playsInline preload="metadata"
                      autoPlay={i === index}
                    />
                  ) : (
                    <img src={item.url} alt={`${title} — photo ${i + 1}`} className="h-full w-full select-none object-contain" draggable={false} />
                  )}
                </div>
              ))}
            </div>
          </div>
          <Dialog.Close asChild>
            <Button variant="ghost" size="icon" className={`absolute right-4 top-4 ${controls}`} aria-label="Fermer" title="Fermer">
              <X className="h-5 w-5" />
            </Button>
          </Dialog.Close>
          {items.length > 1 && (
            <>
              <Button variant="ghost" size="icon" className={`absolute left-4 top-1/2 -translate-y-1/2 ${controls}`} aria-label="Précédent" title="Précédent" onClick={() => carousel?.scrollPrev()}>
                <ChevronLeft className="h-6 w-6" />
              </Button>
              <Button variant="ghost" size="icon" className={`absolute right-4 top-1/2 -translate-y-1/2 ${controls}`} aria-label="Suivant" title="Suivant" onClick={() => carousel?.scrollNext()}>
                <ChevronRight className="h-6 w-6" />
              </Button>
            </>
          )}
          <div className={`pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-full bg-background/20 px-4 py-1.5 text-sm font-medium text-background backdrop-blur-sm ${items[selected]?.type === 'video' ? 'top-4' : 'bottom-6'}`} aria-live="polite" aria-atomic="true">
            {selected + 1} / {items.length}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}