import { listingTitle, listingPlace } from '@/lib/listingTitle';
import { CANCELLATION_SUMMARY } from '@/lib/siteContent';
import OccupantFields from '@/components/payment/OccupantFields';
import { ID_REMINDER, validateOccupant, setReservationOccupant, type Occupant } from '@/lib/occupant';
import { nightlyPrice as listingNightlyPrice } from '@/lib/pricing';
import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  X, ChevronLeft, ChevronRight, Check, Minus, Plus, Loader2, Calendar as CalendarIcon, AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import {
  createReservationHold,
  getCalendarOccupancy,
  occupancyByNight,
  quoteStay,
  type PublicReservationRow,
  type StayQuote,
} from '@/lib/reservationsPublicService';
import { useAuth } from '@/hooks/useAuth';
import { isTypeFurnished } from '@/lib/mockData';
import { getRentMode } from '@/lib/typeHelpers';
import { track } from '@/lib/analytics';
import { openCountrySupport } from '@/lib/contact';
import { useCountryConfig } from '@/hooks/useCountryConfig';
import { LifeBuoy } from 'lucide-react';
import { useLockBackdrop } from '@/hooks/useLockBackdrop';
import SimulatedPaymentPanel from '@/components/payment/SimulatedPaymentPanel';
import { getStayRules } from '@/lib/hostService';
import { Link } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { subscribeCalendarChanges } from '@/lib/calendarLive';

interface Property {
  id: string;
  title: string;
  type?: string;
  price: number;
  quartier: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  images?: string[];
  agent_name?: string;
  agent_phone?: string;
  whatsapp_phone?: string;
  furnished?: boolean;
  country_code?: string;
  features?: any;
}

interface ReservationFlowProps {
  property: Property;
  onClose: () => void;
}

const fmt = (n: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(n);

const MONTHS_FR = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const DAYS_FR = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

const toKey = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const isSameDay = (a: Date, b: Date) => toKey(a) === toKey(b);

// ── Calendrier d'un mois (style Trip.com / Booking) ──
const MonthCalendar = ({
  month, year, today,
  checkIn, checkOut,
  hoverDate,
  bookedNights,
  onSelectDate,
  onHoverDate,
}: {
  month: number; year: number; today: Date;
  checkIn: Date | null; checkOut: Date | null;
  hoverDate: Date | null;
  bookedNights: Set<string>;
  onSelectDate: (d: Date) => void;
  onHoverDate: (d: Date | null) => void;
}) => {
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startDay = (firstDay.getDay() + 6) % 7;

  const cells: (Date | null)[] = [];
  for (let i = 0; i < startDay; i++) cells.push(null);
  for (let d = 1; d <= lastDay.getDate(); d++) cells.push(new Date(year, month, d));

  // Range preview (hover)
  const previewEnd = !checkOut && hoverDate && checkIn && hoverDate > checkIn ? hoverDate : null;
  const rangeStart = checkIn;
  const rangeEnd = checkOut || previewEnd;

  return (
    <div className="flex-1 min-w-0">
      <div className="text-center mb-3">
        <span className="text-sm font-semibold text-foreground">{MONTHS_FR[month]} {year}</span>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {DAYS_FR.map((d, i) => (
          <span key={i} className="text-[10px] font-bold text-muted-foreground py-1">{d}</span>
        ))}
        {cells.map((day, i) => {
          if (!day) return <span key={`e${i}`} />;
          const key = toKey(day);
          const isPast = day < today;
          // Les dates passées sont totalement masquées (cellule vide) pour
          // que le calendrier "commence" visuellement au jour d'aujourd'hui.
          if (isPast) return <span key={`p${i}`} aria-hidden />;
          const isBooked = bookedNights.has(key);
          const isToday = isSameDay(day, today);
          const isCheckIn = checkIn && isSameDay(day, checkIn);
          const isCheckOut = checkOut && isSameDay(day, checkOut);
          const inRange = rangeStart && rangeEnd && day > rangeStart && day < rangeEnd;
          const isExtremity = isCheckIn || isCheckOut;
          const isDisabled = isBooked;

          let cellClass = 'relative h-10 w-full flex flex-col items-center justify-center text-xs font-medium transition-colors ';
          let inner: React.ReactNode = day.getDate();

          if (isBooked) {
            cellClass += 'cursor-not-allowed';
            inner = (
              <>
                <span className="text-destructive/70 line-through">{day.getDate()}</span>
                <span className="text-[7px] leading-none text-destructive/70 font-semibold uppercase">Indispo.</span>
              </>
            );
          } else if (isExtremity) {
            cellClass += 'bg-primary text-primary-foreground rounded-lg font-bold';
          } else if (inRange) {
            cellClass += 'bg-primary/10 text-primary rounded-none';
          } else if (isToday) {
            cellClass += 'text-primary font-bold border border-primary rounded-lg';
          } else {
            cellClass += 'text-foreground hover:bg-muted rounded-lg cursor-pointer';
          }

          const bgClass = isBooked ? 'bg-destructive/10' : '';

          return (
            <button
              key={i}
              disabled={isDisabled}
              onClick={() => !isDisabled && onSelectDate(day)}
              onMouseEnter={() => !isDisabled && onHoverDate(day)}
              onMouseLeave={() => onHoverDate(null)}
              className={`${cellClass} ${bgClass}`}
              aria-label={day.toLocaleDateString('fr-FR')}
            >
              {inner}
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ── Compteur voyageurs ──
const GuestCounter = ({ label, sub, value, onChange, min = 0 }: { label: string; sub?: string; value: number; onChange: (v: number) => void; min?: number }) => (
  <div className="flex items-center justify-between py-2">
    <div>
      <p className="text-sm font-semibold text-foreground">{label}</p>
      {sub && <p className="text-[11px] text-muted-foreground">{sub}</p>}
    </div>
    <div className="flex items-center gap-3">
      <button
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        className="w-8 h-8 rounded-full border border-border flex items-center justify-center disabled:opacity-30 hover:bg-muted"
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className="w-6 text-center text-sm font-semibold tabular-nums">{value}</span>
      <button
        onClick={() => onChange(value + 1)}
        className="w-8 h-8 rounded-full border border-border flex items-center justify-center hover:bg-muted"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  </div>
);

const ReservationFlow = ({ property, onClose }: ReservationFlowProps) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const country = useCountryConfig();
  useLockBackdrop(true);
  const { user: authUser, openAuthModal } = useAuth();


  const [step, setStep] = useState<1 | 2 | 3>(1);
  const today = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }, []);
  const [calMonth, setCalMonth] = useState(today.getMonth());
  const [calYear, setCalYear] = useState(today.getFullYear());

  const [checkIn, setCheckIn] = useState<Date | null>(null);
  const [checkOut, setCheckOut] = useState<Date | null>(null);
  const [hoverDate, setHoverDate] = useState<Date | null>(null);

  // Guest counter removed — single occupant by default
  const guestsCount = 1;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [forOther, setForOther] = useState(false);
  const [occupant, setOccupant] = useState<Occupant>({ name: '', phone: '', relation: '' });

  const [bookedNights, setBookedNights] = useState<Set<string>>(new Set());
  const [calendarLoading, setCalendarLoading] = useState(true);
  const [calendarError, setCalendarError] = useState(false);
  const [priorityConflict, setPriorityConflict] = useState(false);
  const [conflict, setConflict] = useState<{ from: Date; next: Date | null } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<(PublicReservationRow & { hold_expires_at?: string }) | null>(null);
  const [quote, setQuote] = useState<StayQuote | null>(null);
  const [minNights, setMinNights] = useState(1);
  useEffect(() => { getStayRules(property.id).then(r => setMinNights(r?.min_nights ?? 1)); }, [property.id]);
  const [alternatives, setAlternatives] = useState<Array<{ id: string; title: string; quartier: string; price: number; image: string | null }>>([]);

  // Window viewport (responsive : 2 mois desktop, 1 mobile)
  const [isDesktop, setIsDesktop] = useState(() => typeof window !== 'undefined' ? window.innerWidth >= 768 : true);
  useEffect(() => {
    const onR = () => setIsDesktop(window.innerWidth >= 768);
    window.addEventListener('resize', onR);
    return () => window.removeEventListener('resize', onR);
  }, []);

  // Load booked dates + prefill from auth
  useEffect(() => {
    let cancelled = false;
    const refreshCalendar = async () => {
      try {
        const rows = await getCalendarOccupancy(property.id, true);
        if (cancelled) return;
        setBookedNights(new Set(occupancyByNight(rows).keys()));
        setCalendarError(false);
      } catch { if (!cancelled) setCalendarError(true); }
      finally { if (!cancelled) setCalendarLoading(false); }
    };
    void refreshCalendar();
    const unsubscribe = subscribeCalendarChanges(property.id, () => { void refreshCalendar(); });
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (cancelled || !user) return;
      setEmail(user.email ?? '');
      const meta = (user.user_metadata ?? {}) as Record<string, any>;
      if (meta.full_name) setName(meta.full_name);
      if (meta.phone) setPhone(meta.phone);
      const { data: profile } = await supabase.from('profiles').select('full_name, phone').eq('id', user.id).maybeSingle();
      if (cancelled || !profile) return;
      if (profile.full_name) setName(profile.full_name);
      if (profile.phone) setPhone(profile.phone);
    })();
    return () => { cancelled = true; unsubscribe(); };
  }, [property.id]);

  // Find next free night after a given date
  const nextFreeNight = (from: Date): Date | null => {
    const cur = new Date(from);
    for (let i = 0; i < 365; i++) {
      cur.setDate(cur.getDate() + 1);
      if (!bookedNights.has(toKey(cur)) && cur >= today) return new Date(cur);
    }
    return null;
  };

  // Range contains a booked night ?
  const rangeHasBooked = (start: Date, end: Date): Date | null => {
    const cur = new Date(start);
    while (cur < end) {
      if (bookedNights.has(toKey(cur))) return new Date(cur);
      cur.setDate(cur.getDate() + 1);
    }
    return null;
  };

  const handleSelectDate = (d: Date) => {
    setPriorityConflict(false);
    setConflict(null);
    if (!checkIn || (checkIn && checkOut)) {
      setCheckIn(d);
      setCheckOut(null);
      return;
    }
    if (d <= checkIn) {
      setCheckIn(d);
      setCheckOut(null);
      return;
    }
    // Validate range
    const conflictDate = rangeHasBooked(checkIn, d);
    if (conflictDate) {
      setConflict({ from: conflictDate, next: nextFreeNight(conflictDate) });
      setAlternatives([]);
      (supabase as any).rpc('suggest_alternatives', { _property_id: property.id, _check_in: toKey(checkIn), _check_out: toKey(d), _limit: 3 })
        .then(({ data }: any) => setAlternatives(Array.isArray(data) ? data : []));
      return;
    }
    setCheckOut(d);
  };

  const nights = checkIn && checkOut
    ? Math.max(1, Math.round((checkOut.getTime() - checkIn.getTime()) / 86400000))
    : 0;

  const isFurnished = isTypeFurnished(property.type || '') || property.furnished || false;
  // Cadence : Ghana meublé long terme = "mois", BF/ML meublé court séjour = "nuit"
  const rentMode = getRentMode(property as any);
  const isMonthlyMode = isFurnished && rentMode === 'mois';
  // Nombre d'unités selon la cadence (nuits ou mois). On garde "nights" comme nom de variable historique
  // mais on calcule en mois (arrondi sup, min 1) si le bien est en location mensuelle.
  const months = checkIn && checkOut
    ? Math.max(1, Math.ceil(((checkOut.getTime() - checkIn.getTime()) / 86400000) / 30))
    : 0;
  const unitCount = isMonthlyMode ? months : nights;
  const unitPrice = listingNightlyPrice(property);
  const nightlyPrice = unitPrice; // alias retro-compat
  // Devis serveur (tarifs spéciaux, promotions) pour les séjours à la nuit
  useEffect(() => {
    setQuote(null);
    if (!checkIn || !checkOut) return;
    let off = false;
    quoteStay(property.id, toKey(checkIn), toKey(checkOut)).then(q => { if (!off) setQuote(q); });
    return () => { off = true; };
  }, [checkIn, checkOut, property.id]);
  // Le devis serveur (à la nuit) fait foi : c'est exactement le montant réservé et payé.
  const totalPrice = quote ? Number(quote.total) : unitPrice * unitCount;
  const displayUnits = quote ? Number(quote.nights) : unitCount;
  const unitLabelShort = quote || !isMonthlyMode ? (displayUnits > 1 ? t('reservation.nuits') : t('reservation.nuit')) : 'mois';

  const formatDate = (d: Date | null) => d ? d.toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: 'short' }) : '';
  const formatDateLong = (d: Date | null) => d ? d.toLocaleDateString('fr-FR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }) : '';

  const goPrevMonth = () => { if (calMonth === 0) { setCalMonth(11); setCalYear(y => y - 1); } else setCalMonth(m => m - 1); };
  const goNextMonth = () => { if (calMonth === 11) { setCalMonth(0); setCalYear(y => y + 1); } else setCalMonth(m => m + 1); };

  const canGoBack = useMemo(() => {
    const prevMonth = calMonth === 0 ? 11 : calMonth - 1;
    const prevYear = calMonth === 0 ? calYear - 1 : calYear;
    const lastOfPrev = new Date(prevYear, prevMonth + 1, 0);
    return lastOfPrev >= today;
  }, [calMonth, calYear, today]);

  const validEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

  const handleConfirm = async () => {
    if (submitting || calendarLoading || calendarError) return;
    if (!checkIn || !checkOut || nights === 0) return;
    if (conflict) {
      toast({ title: 'Dates indisponibles', description: 'Choisissez d\'autres dates.', variant: 'destructive' }); return;
    }
    // Vérif d'authentification — l'utilisateur doit être connecté pour réserver
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast({ title: 'Connexion requise', description: 'Un compte est nécessaire pour réserver.' });
      openAuthModal('Connectez-vous pour réserver ce logement.');
      return;
    }
    if (!name.trim() || name.trim().length < 2) {
      toast({ title: 'Nom requis', variant: 'destructive' }); return;
    }
    if (!validEmail(email)) {
      toast({ title: 'Email invalide', variant: 'destructive' }); return;
    }
    if (!phone.trim() || phone.replace(/\D/g, '').length < 6) {
      toast({ title: 'Téléphone requis', variant: 'destructive' }); return;
    }
    if (forOther) {
      const occupantError = validateOccupant(occupant);
      if (occupantError) { toast({ title: occupantError, variant: 'destructive' }); setStep(2); return; }
    }
    setSubmitting(true);

    try {
      // Disponibilité, prix et protection temporaire vérifiés côté serveur
      const { row, error } = await createReservationHold({
        propertyId: property.id,
        checkIn: toKey(checkIn),
        checkOut: toKey(checkOut),
        guests: guestsCount,
        name: name.trim(),
        phone: phone.trim(),
        message: message.trim() || null,
      });
      if (error || !row) {
        const msg = error?.message || '';
        if (/disponible/i.test(msg)) {
          setPriorityConflict(true);
          const { data } = await (supabase as any).rpc('suggest_alternatives', { _property_id: property.id, _check_in: toKey(checkIn), _check_out: toKey(checkOut), _limit: 3 });
          setAlternatives(Array.isArray(data) ? data : []);
          const rows = await getCalendarOccupancy(property.id);
          setBookedNights(new Set(occupancyByNight(rows).keys()));
          setCheckIn(null);
          setCheckOut(null);
          setStep(1);
          return;
        }
        throw error || new Error('Réservation impossible');
      }
      if (forOther) {
        try { await setReservationOccupant(row.id, occupant); }
        catch (e: any) { toast({ title: 'Personne qui séjourne non enregistrée', description: `${e?.message ?? ''} Vous pourrez l’indiquer dans « Mes séjours ».`, variant: 'destructive' }); }
      }
      track('reservation_submitted', { property_id: property.id, nights, total: totalPrice });
      setSubmitted(row);
    } catch (err: any) {
      console.error('Reservation error', err);
      toast({ title: 'Erreur', description: err?.message ?? 'Réessayez.', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  // ── Rendu écran de confirmation ──
  if (submitted) {
    return createPortal(
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 bg-foreground/40 z-[800] flex items-center justify-center p-4">
        <motion.div initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="bg-card rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto border border-border">
          <div className="p-6 text-center">
            <h3 className="text-lg font-bold text-foreground mb-1">Paiement Mobile Money</h3>
            <p className="text-xs text-muted-foreground mb-4">
              Vos dates sont protégées temporairement. Finalisez le paiement simulé avant la fin du compte à rebours.
            </p>
            <div className="bg-muted/50 rounded-xl p-3 space-y-1.5 text-xs text-left mb-4">
              <div className="flex justify-between"><span className="text-muted-foreground">Bien</span><span className="font-semibold">{property.title}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">{t('reservation.arrivee')}</span><span className="font-semibold">{formatDateLong(checkIn)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">{t('reservation.depart')}</span><span className="font-semibold">{formatDateLong(checkOut)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Durée</span><span className="font-semibold">{displayUnits} {unitLabelShort}</span></div>
            </div>
            <SimulatedPaymentPanel
              stay={{
                id: submitted.id,
                confirmation_number: submitted.confirmation_number,
                total_price: Number(submitted.total_price),
                hold_expires_at: submitted.hold_expires_at ?? null,
                property_title: property.title,
              }}
              defaultPhone={phone}
              onRestartBooking={() => { setSubmitted(null); setStep(1); setCheckIn(null); setCheckOut(null); }}
            />
            <Link to="/mon-compte?tab=sejours" onClick={onClose} className="mt-4 block text-xs font-semibold text-primary hover:underline">
              Suivre mes séjours et reçus
            </Link>

            <button
              type="button"
              onClick={() => openCountrySupport(country, `Réservation ${submitted.confirmation_number} — ${property.title}`)}
              className="w-full text-xs text-muted-foreground hover:text-foreground flex items-center justify-center gap-1.5 py-2 mb-3"
            >
              <LifeBuoy className="h-3 w-3" /> Besoin d'aide ? Contacter le service client {country.flag_emoji}
            </button>

            <Button onClick={onClose} className="w-full bg-primary text-primary-foreground">{t('reservation.fermer')}</Button>
          </div>
        </motion.div>
      </motion.div>, document.body
    );
  }

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 bg-foreground/40 z-[800] flex items-center justify-center p-2 sm:p-4"
      role="dialog" aria-modal="true" aria-label={t('reservation.titre')}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.div
        initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
        className="bg-card rounded-2xl shadow-xl w-full max-w-2xl max-h-[95vh] overflow-y-auto border border-border"
      >
        {/* Header + progress */}
        <div className="sticky top-0 z-10 bg-card border-b border-border">
          <div className="flex items-center justify-between p-4">
            <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
              <CalendarIcon className="h-4 w-4 text-primary" /> {t('reservation.titre')}
            </h2>
            <Button variant="ghost" size="icon" aria-label="Fermer la réservation" onClick={onClose} className="h-7 w-7 rounded-lg"><X className="h-4 w-4" /></Button>
          </div>
          {/* Steps */}
          <div className="px-4 pb-3">
            <div className="flex items-center justify-between text-[11px] font-semibold mb-2">
              <span className={step >= 1 ? 'text-primary' : 'text-muted-foreground'}>① {t('reservation.etape1')}</span>
              <span className={step >= 2 ? 'text-primary' : 'text-muted-foreground'}>② {t('reservation.etape2')}</span>
              <span className={step >= 3 ? 'text-primary' : 'text-muted-foreground'}>③ {t('reservation.etape3')}</span>
            </div>
            <div className="h-1 rounded-full bg-muted overflow-hidden">
              <div className="h-full bg-primary transition-all duration-300" style={{ width: `${(step / 3) * 100}%` }} />
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          {/* ── ÉTAPE 1 ── */}
          {step === 1 && (
            <div className="space-y-5">
              <p className="text-xs text-muted-foreground">
                <strong className="text-foreground">{property.title}</strong> · {property.quartier}
              </p>
              {priorityConflict && (
                <div role="status" className="rounded-lg border border-secondary/40 bg-secondary/10 p-3 text-sm space-y-2">
                  <p className="font-semibold">Une demande précédente est prioritaire sur ces dates.</p>
                  <p className="text-xs text-muted-foreground">Aucune réservation ni paiement n’a été créé pour vous. Choisissez d’autres dates ou un autre logement disponible.</p>
                  {alternatives.map(a => <Link key={a.id} to={`/property/${a.id}`} onClick={onClose} className="flex items-center gap-2 rounded-lg bg-card p-2 text-xs text-primary">
                    {a.image && <img src={a.image} alt="" className="h-9 w-12 rounded object-cover" />}
                    <span className="min-w-0 flex-1">{a.title} · {a.quartier}</span>
                  </Link>)}
                </div>
              )}

              {/* Calendar header navigation */}
              <div className="flex items-center justify-between">
                <button
                  onClick={goPrevMonth}
                  disabled={!canGoBack}
                  className="p-1.5 rounded hover:bg-muted disabled:opacity-30"
                  aria-label="Mois précédent"
                ><ChevronLeft className="h-4 w-4" /></button>
                <span className="text-xs text-muted-foreground">Sélectionnez votre arrivée puis votre départ</span>
                <button onClick={goNextMonth} className="p-1.5 rounded hover:bg-muted" aria-label="Mois suivant">
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              {calendarError && <p role="alert" className="text-xs text-destructive">Disponibilités momentanément inaccessibles. La réservation reste suspendue jusqu’à leur actualisation.</p>}
              {/* Calendars */}
              <div className={`flex gap-4 ${calendarLoading || calendarError ? 'pointer-events-none opacity-50' : ''}`} aria-busy={calendarLoading}>
                <MonthCalendar
                  month={calMonth} year={calYear} today={today}
                  checkIn={checkIn} checkOut={checkOut} hoverDate={hoverDate}
                  bookedNights={bookedNights}
                  onSelectDate={handleSelectDate}
                  onHoverDate={setHoverDate}
                />
                {isDesktop && (() => {
                  const nm = calMonth === 11 ? 0 : calMonth + 1;
                  const ny = calMonth === 11 ? calYear + 1 : calYear;
                  return (
                    <MonthCalendar
                      month={nm} year={ny} today={today}
                      checkIn={checkIn} checkOut={checkOut} hoverDate={hoverDate}
                      bookedNights={bookedNights}
                      onSelectDate={handleSelectDate}
                      onHoverDate={setHoverDate}
                    />
                  );
                })()}
              </div>

              {/* Legend */}
              <div className="flex gap-4 text-[10px] text-muted-foreground flex-wrap">
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-primary" /> Sélectionné</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-primary/10" /> Période</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-destructive/10" /> Indisponible</span>
              </div>

              {/* Conflict popup */}
              <AnimatePresence>
                {conflict && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                    className="bg-destructive/10 border border-destructive/30 rounded-xl p-4 flex gap-3"
                  >
                    <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                    <div className="flex-1 text-xs">
                      <p className="font-bold text-destructive mb-1">{t('reservation.indisponible_titre')}</p>
                      <p className="text-foreground/80">
                        La période sélectionnée inclut le <strong>{formatDateLong(conflict.from)}</strong> qui est déjà réservé.
                      </p>
                      {conflict.next && (
                        <p className="mt-1 text-foreground/80">
                          {t('reservation.prochaines_dispos')} : <strong>{formatDateLong(conflict.next)}</strong>
                        </p>
                      )}
                      {alternatives.length > 0 && (
                        <div className="mt-2 space-y-1.5">
                          <p className="font-semibold text-foreground">Libres sur ces dates :</p>
                          {alternatives.map(a => (
                            <Link key={a.id} to={`/property/${a.id}`} onClick={onClose} className="flex items-center gap-2 rounded-lg bg-card border border-border p-1.5 hover:bg-muted">
                              {a.image && <img src={a.image} alt="" className="h-9 w-12 rounded object-cover" />}
                              <span className="min-w-0 flex-1 truncate font-medium text-foreground">{a.title}</span>
                              <span className="text-muted-foreground shrink-0">{a.quartier}</span>
                            </Link>
                          ))}
                        </div>
                      )}
                      <button onClick={() => setConflict(null)} className="mt-2 text-primary font-semibold hover:underline">Choisir d'autres dates</button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Selected summary */}
              {checkIn && (
                <div className="bg-muted/50 rounded-xl p-3 flex items-center justify-between text-sm">
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase font-bold">{t('reservation.arrivee')}</p>
                    <p className="font-semibold">{formatDate(checkIn)}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase font-bold">{t('reservation.depart')}</p>
                    <p className="font-semibold">{checkOut ? formatDate(checkOut) : '—'}</p>
                  </div>
                  {unitCount > 0 && (
                    <div className="text-right">
                      <p className="text-[10px] text-muted-foreground uppercase font-bold">Durée</p>
                      <p className="font-semibold">{displayUnits} {unitLabelShort}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Guest counter removed per simplified flow */}
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-card border border-border" />Disponible</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-muted line-through" />Indisponible</span>
              </div>
              {!authUser && (
                <p className="text-[11px] text-muted-foreground">Un compte SapSapHouse est nécessaire pour réserver — la connexion vous sera demandée.</p>
              )}

              {minNights > 1 && (
                <p className={`text-xs ${nights > 0 && nights < minNights ? 'font-semibold text-destructive' : 'text-muted-foreground'}`}>Séjour minimum pour ce logement : {minNights} nuits.</p>
              )}
              <Button
                onClick={() => setStep(2)}
                disabled={!checkIn || !checkOut || nights < minNights || calendarLoading || calendarError || !!(checkIn && checkOut && rangeHasBooked(checkIn, checkOut))}
                className="w-full bg-primary text-primary-foreground h-11"
              >
                {t('reservation.continuer')}
              </Button>
            </div>
          )}

          {/* ── ÉTAPE 2 ── */}
          {step === 2 && (
            <div className="space-y-3">
              <input
                type="text" placeholder={t('reservation.nom_complet') + ' *'}
                value={name} onChange={e => setName(e.target.value.slice(0, 100))}
                className="w-full px-3 py-2.5 rounded-lg border border-border text-sm bg-background"
              />
              <input
                type="email" placeholder={t('reservation.email') + ' *'}
                value={email} onChange={e => setEmail(e.target.value.slice(0, 255))}
                className="w-full px-3 py-2.5 rounded-lg border border-border text-sm bg-background"
              />
              <input
                type="tel" placeholder={t('reservation.telephone') + ' *'}
                value={phone} onChange={e => setPhone(e.target.value.slice(0, 30))}
                className="w-full px-3 py-2.5 rounded-lg border border-border text-sm bg-background"
              />
              <textarea
                placeholder={t('reservation.message_optionnel')}
                value={message} onChange={e => setMessage(e.target.value.slice(0, 500))}
                rows={3}
                className="w-full px-3 py-2.5 rounded-lg border border-border text-sm bg-background resize-none"
              />
              <OccupantFields forOther={forOther} occupant={occupant} onForOther={setForOther} onChange={setOccupant} />
              <div className="flex gap-2 pt-2">
                <Button variant="outline" onClick={() => setStep(1)} className="flex-1 h-11">
                  <ChevronLeft className="h-4 w-4 mr-1" /> {t('reservation.retour')}
                </Button>
                <Button onClick={() => { const err = forOther ? validateOccupant(occupant) : null; if (err) { toast({ title: err, variant: 'destructive' }); return; } setStep(3); }} className="flex-1 h-11 bg-primary text-primary-foreground">
                  {t('reservation.continuer')}
                </Button>
              </div>
            </div>
          )}

          {/* ── ÉTAPE 3 ── */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="flex gap-3">
                <img
                  src={property.images?.[0] || 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=200'}
                  className="w-24 h-20 rounded-lg object-cover" alt=""
                />
                <div>
                  <h4 className="text-sm font-bold text-foreground break-words">{listingTitle(property as any)}</h4>
                  <p className="text-xs text-muted-foreground">{listingPlace(property as any)}</p>
                </div>
              </div>

              <div className="bg-muted/50 rounded-xl p-4 space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">{t('reservation.arrivee')}</span><span className="font-semibold">{formatDateLong(checkIn)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">{t('reservation.depart')}</span><span className="font-semibold">{formatDateLong(checkOut)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Durée</span><span className="font-semibold">{displayUnits} {unitLabelShort}</span></div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground shrink-0">Séjournera</span><span className="font-semibold text-right break-words">{forOther ? occupant.name.trim() : (name.trim() || 'Moi')}</span></div>
                {forOther && <div className="flex justify-between gap-3"><span className="text-muted-foreground shrink-0">Réservé par</span><span className="font-semibold text-right break-words">{name.trim()}</span></div>}
              </div>

              <div className="bg-card border border-border rounded-xl p-4">
                <div className="flex justify-between text-sm text-foreground">
                  <span>{displayUnits} {unitLabelShort} × {fmt(quote ? Number(quote.base_per_night) : unitPrice)} {(property as any).currency || 'FCFA'}</span>
                  <span className="font-semibold">{fmt(quote ? Number(quote.subtotal) : totalPrice)} {(property as any).currency || 'FCFA'}</span>
                </div>
                {quote && Number(quote.discount) !== 0 && (
                  <div className="flex justify-between text-sm text-secondary mt-1">
                    <span>{Number((quote as any).monthly_discount_pct) > 0 ? `Réduction séjour d’un mois (−${(quote as any).monthly_discount_pct} %)` : Number(quote.discount) > 0 ? 'Réduction / promotion' : 'Tarif spécial'}</span>
                    <span>{Number(quote.discount) > 0 ? '−' : '+'}{fmt(Math.abs(Number(quote.discount)))} {(property as any).currency || 'FCFA'}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 mt-2 border-t border-border text-base font-bold">
                  <span>{t('reservation.total')}</span>
                  <span className="text-primary">{fmt(totalPrice)} {(property as any).currency || 'FCFA'}</span>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <Button
                  onClick={handleConfirm} disabled={submitting || calendarLoading || calendarError}
                  className="w-full bg-primary text-primary-foreground h-12 text-sm font-semibold"
                >
                  {submitting ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Envoi…</> : 'Réserver et passer au paiement'}
                </Button>
                <p className="text-xs text-center text-foreground">{ID_REMINDER}</p>
                <p className="text-[11px] text-center text-muted-foreground">
                  {CANCELLATION_SUMMARY}{' '}
                  <Link to="/remboursement-annulation" target="_blank" className="underline hover:text-foreground">Remboursement et annulation</Link>
                </p>
                <p className="text-[11px] text-center text-muted-foreground">
                  Étape suivante : paiement Orange Money ou Moov Money (mode simulation, aucun argent réel).
                </p>
                <Button variant="outline" onClick={() => setStep(2)} className="w-full h-9 text-xs">
                  <ChevronLeft className="h-3 w-3 mr-1" /> {t('reservation.retour')}
                </Button>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>, document.body
  );
};

export default ReservationFlow;
