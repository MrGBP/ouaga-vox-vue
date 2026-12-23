import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { OPEN_COOKIES_EVENT, readCookieChoice, saveCookieChoice } from '@/lib/cookieConsent';

/** Bandeau cookies : trois boutons de même taille ; rien d'optionnel sans accord ; choix gardé 6 mois. */
export default function CookieBanner() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(() => readCookieChoice() === null);
  const [custom, setCustom] = useState(false);
  const [audience, setAudience] = useState(false);
  const [ads, setAds] = useState(false);

  useEffect(() => {
    const reopen = () => {
      const c = readCookieChoice();
      setAudience(c?.audience ?? false); setAds(c?.ads ?? false);
      setCustom(true); setOpen(true);
    };
    window.addEventListener(OPEN_COOKIES_EVENT, reopen);
    return () => window.removeEventListener(OPEN_COOKIES_EVENT, reopen);
  }, []);

  if (!open || pathname.startsWith('/admin')) return null;
  const choose = (a: boolean, b: boolean) => { saveCookieChoice({ audience: a, ads: b }); setOpen(false); setCustom(false); };
  const btn = 'h-11 w-full text-sm font-semibold';

  return (
    <div role="dialog" aria-label="Choix des cookies" className="pointer-events-none fixed inset-x-0 bottom-0 z-[950] p-3 sm:p-4">
      <div className="pointer-events-auto mx-auto max-w-3xl rounded-2xl border border-border bg-card p-4 shadow-xl sm:p-5">
        <p className="text-sm font-bold text-foreground">Vos choix de cookies</p>
        <p className="mt-1 text-xs text-muted-foreground">
          SapSapHouse utilise des cookies nécessaires au fonctionnement du site. Avec votre accord, d'autres servent à mesurer l'audience et à la publicité.
        </p>
        {custom && (
          <ul className="mt-3 divide-y divide-border rounded-xl border border-border text-sm">
            <li className="flex items-center justify-between gap-3 p-3"><span><span className="font-semibold text-foreground">Nécessaires</span><span className="block text-xs text-muted-foreground">Connexion, réservation, sécurité. Toujours actifs.</span></span><Switch checked disabled aria-label="Cookies nécessaires" /></li>
            <li className="flex items-center justify-between gap-3 p-3"><span><span className="font-semibold text-foreground">Mesure d'audience</span><span className="block text-xs text-muted-foreground">Savoir quelles pages sont consultées.</span></span><Switch checked={audience} onCheckedChange={setAudience} aria-label="Mesure d'audience" /></li>
            <li className="flex items-center justify-between gap-3 p-3"><span><span className="font-semibold text-foreground">Publicité</span><span className="block text-xs text-muted-foreground">Pixel Meta, pour mesurer nos publicités.</span></span><Switch checked={ads} onCheckedChange={setAds} aria-label="Publicité" /></li>
          </ul>
        )}
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Button variant="outline" className={btn} onClick={() => choose(true, true)}>Accepter</Button>
          <Button variant="outline" className={btn} onClick={() => choose(false, false)}>Refuser</Button>
          {custom
            ? <Button variant="outline" className={btn} onClick={() => choose(audience, ads)}>Enregistrer mes choix</Button>
            : <Button variant="outline" className={btn} onClick={() => setCustom(true)}>Personnaliser</Button>}
        </div>
      </div>
    </div>
  );
}
