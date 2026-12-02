import { useEffect, useRef, useState } from "react";
import { usePWAInstall } from "@/hooks/usePWAInstall";
import { X, Share, Zap, WifiOff, Bell } from "lucide-react";

const SNOOZE_KEY = "sapsap_pwa_snoozed_until";
const COUNT_KEY = "sapsap_pwa_dismiss_count";
const SESSION_KEY = "sapsap_pwa_shown_session";
const DAY = 24 * 60 * 60 * 1000;
// Chaque refus espace davantage le prochain rappel : 3 j, 7 j, 30 j
const SNOOZES = [3 * DAY, 7 * DAY, 30 * DAY];

// L'invitation change de place à chaque apparition : en bas ou en haut, à gauche, au centre ou à droite.
type Placement = { anchor: "top" | "bottom"; align: "left" | "center" | "right"; lift: number };
const PLACEMENTS: Placement[] = [
  { anchor: "bottom", align: "center", lift: 78 },
  { anchor: "bottom", align: "left", lift: 78 },
  { anchor: "bottom", align: "right", lift: 78 },
  { anchor: "bottom", align: "center", lift: 150 },
  { anchor: "bottom", align: "left", lift: 178 },
  { anchor: "bottom", align: "right", lift: 178 },
  { anchor: "top", align: "right", lift: 112 },
  { anchor: "top", align: "left", lift: 112 },
  { anchor: "top", align: "center", lift: 112 },
];
const PLACE_KEY = "sapsap_pwa_last_place";
// Les pages à en-tête haut (résultats, recherche) gardent l'invitation en bas pour ne rien masquer.
function pickPlacement(pathname: string): Placement {
  const tallHeader = /^\/(resultats|recherche)/.test(pathname);
  const allowed = PLACEMENTS.map((p, i) => ({ p, i })).filter(
    ({ p }) => p.anchor === "bottom" || !tallHeader
  );
  const last = Number(sessionStorage.getItem(PLACE_KEY) || -1);
  let slot = allowed[Math.floor(Math.random() * allowed.length)];
  if (slot.i === last) {
    const others = allowed.filter((a) => a.i !== last);
    slot = others[Math.floor(Math.random() * others.length)] ?? slot;
  }
  sessionStorage.setItem(PLACE_KEY, String(slot.i));
  return slot.p;
}

function isMobileOrTablet() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 1280;
}
const isPropertyPath = (p: string) => /^\/(property|bien)\//.test(p);

export default function PWAInstallBanner() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [placement, setPlacement] = useState<Placement>(PLACEMENTS[0]);
  const shownRef = useRef(false);

  useEffect(() => {
    if (isInstalled || !isMobileOrTablet() || (!isInstallable && !isIOS)) return;
    if (Number(localStorage.getItem(SNOOZE_KEY) || 0) > Date.now()) return;
    if (sessionStorage.getItem(SESSION_KEY)) return; // une seule fois par visite

    const show = () => {
      if (shownRef.current) return;
      shownRef.current = true;
      sessionStorage.setItem(SESSION_KEY, "1");
      setPlacement(pickPlacement(window.location.pathname));
      setVisible(true);
    };

    // Moments opportuns : 2e fiche consultée, ou exploration engagée (défilement profond après 20 s)
    const seen = new Set<string>();
    let lastPath = "";
    const startedAt = Date.now();
    const tick = setInterval(() => {
      const p = window.location.pathname;
      if (p === lastPath) return;
      lastPath = p;
      if (isPropertyPath(p)) {
        seen.add(p);
        if (seen.size >= 2) setTimeout(show, 2500);
      }
    }, 800);
    let scrolled = 0;
    let lastY = new WeakMap<EventTarget, number>();
    const onScroll = (e: Event) => {
      const t = e.target as any;
      const y = t === document ? window.scrollY : t?.scrollTop ?? 0;
      const prev = lastY.get(t) ?? y;
      scrolled += Math.abs(y - prev);
      lastY.set(t, y);
      if (scrolled > 2500 && Date.now() - startedAt > 20_000 && !isPropertyPath(window.location.pathname)) show();
    };
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      clearInterval(tick);
      document.removeEventListener("scroll", onScroll, { capture: true } as any);
    };
  }, [isInstallable, isInstalled, isIOS]);

  if (!visible || isInstalled) return null;

  const dismiss = () => {
    const n = Number(localStorage.getItem(COUNT_KEY) || 0);
    localStorage.setItem(COUNT_KEY, String(n + 1));
    localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZES[Math.min(n, SNOOZES.length - 1)]));
    setLeaving(true);
    setTimeout(() => setVisible(false), 250);
  };
  const handleInstall = async () => {
    const r = await install();
    if (r === "accepted") {
      localStorage.setItem(SNOOZE_KEY, String(Date.now() + 365 * DAY));
      setVisible(false);
    }
  };

  return (
    <div
      className={`fixed z-[250] transition-all duration-300 ${
        leaving
          ? `opacity-0 ${placement.anchor === "top" ? "-translate-y-4" : "translate-y-4"}`
          : `animate-in fade-in ${placement.anchor === "top" ? "slide-in-from-top-6" : "slide-in-from-bottom-6"}`
      }`}
      style={{
        left: 12,
        right: 12,
        maxWidth: 448,
        marginLeft: placement.align === "left" ? 0 : "auto",
        marginRight: placement.align === "right" ? 0 : "auto",
        ...(placement.anchor === "top"
          ? { top: `calc(env(safe-area-inset-top, 0px) + ${placement.lift}px)` }
          : { bottom: `calc(env(safe-area-inset-bottom, 0px) + ${placement.lift}px)` }),
      }}
      role="dialog"
      aria-label="Installer SapSapHouse"
    >
      <div className="relative overflow-hidden rounded-3xl bg-primary text-primary-foreground shadow-[0_18px_40px_-12px_rgba(26,53,96,0.55)]">
        <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-accent/30 blur-2xl" />
        <button onClick={dismiss} aria-label="Fermer" className="absolute right-2.5 top-2.5 rounded-full p-1.5 text-primary-foreground/60 hover:bg-white/10 hover:text-primary-foreground">
          <X className="h-4 w-4" />
        </button>
        <div className="relative flex items-center gap-3 p-4 pr-10">
          <div className="rounded-2xl bg-white p-1.5 shadow-md shrink-0">
            <img src="/icons/icon-96x96.png" alt="" className="h-10 w-10 rounded-xl" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-[15px] font-semibold leading-tight">SapSapHouse sur votre écran d'accueil</div>
            <div className="mt-1 text-xs text-primary-foreground/70">
              {isIOS ? (
                <>Touchez <Share className="mx-0.5 inline h-3 w-3" /> puis « Sur l'écran d'accueil ».</>
              ) : (
                "Retrouvez vos biens favoris en un geste."
              )}
            </div>
          </div>
        </div>
        <div className="relative flex items-center gap-3 px-4 pb-4">
          <div className="flex flex-1 gap-3 text-[11px] text-primary-foreground/70">
            <span className="flex items-center gap-1"><Zap className="h-3 w-3 text-accent" />Rapide</span>
            <span className="flex items-center gap-1"><Bell className="h-3 w-3 text-accent" />Alertes</span>
            <span className="flex items-center gap-1"><WifiOff className="h-3 w-3 text-accent" />Léger</span>
          </div>
          {isIOS ? (
            <button onClick={dismiss} className="rounded-full bg-white/10 px-4 py-2 text-xs font-medium">Compris</button>
          ) : (
            <>
              <button onClick={dismiss} className="px-2 py-2 text-xs text-primary-foreground/70 hover:text-primary-foreground">Plus tard</button>
              <button onClick={handleInstall} className="rounded-full bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground shadow-md active:scale-95 transition-transform">Installer</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
