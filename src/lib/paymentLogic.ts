// Pure helpers for the simulated Mobile Money flow — no network, safe to unit-test.

export type PaymentOperatorCode = 'orange_money' | 'moov_money';

export interface PaymentOperator {
  code: PaymentOperatorCode;
  name: string;
  receiver: string;
  display_name: string;
  syntax: string;
  enabled: boolean;
}

export type PaymentStatus =
  | 'not_initiated' | 'initiated' | 'awaiting_confirmation' | 'otp_incorrect'
  | 'simulated_validated' | 'simulated_failed' | 'cancelled' | 'simulated_refunded' | 'awaiting_real_verification';

export type StayStatus =
  | 'awaiting_payment' | 'paid_awaiting_owner' | 'pending' | 'confirmed' | 'refused' | 'expired' | 'cancelled';

/** Fallback only — the source of truth is the admin-editable `payment_operators` setting. */
export const DEFAULT_OPERATORS: PaymentOperator[] = [
  { code: 'orange_money', name: 'Orange Money', receiver: '57976660', display_name: 'SapSapHouse', syntax: 'TEST-OMENVOI{RECEIVER}{AMOUNT}{REF}#', enabled: true },
  { code: 'moov_money', name: 'Moov Money', receiver: '50442595', display_name: 'SapSapHouse', syntax: 'TEST-MOOVENVOI{RECEIVER}{AMOUNT}{REF}#', enabled: true },
];

/** Non-executable teaching string. Always prefixed with TEST- so it can never be a real operator code. */
export function buildTransferSyntax(op: Pick<PaymentOperator, 'syntax' | 'receiver'>, amount: number, reference: string): string {
  const raw = (op.syntax || 'TEST-ENVOI{RECEIVER}{AMOUNT}{REF}#')
    .replace('{RECEIVER}', op.receiver)
    .replace('{AMOUNT}', String(Math.round(amount)))
    .replace('{REF}', reference);
  return raw.startsWith('TEST-') ? raw : `TEST-${raw}`;
}

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  not_initiated: 'Non initié',
  initiated: 'Initié',
  awaiting_confirmation: 'En attente de confirmation',
  otp_incorrect: 'OTP incorrect',
  simulated_validated: 'Simulation validée',
  simulated_failed: 'Simulation échouée',
  cancelled: 'Annulé',
  simulated_refunded: 'Remboursement simulé',
  awaiting_real_verification: 'En attente de vérification réelle',
};

export const STAY_STATUS_LABEL: Record<StayStatus, string> = {
  awaiting_payment: 'En attente de paiement',
  paid_awaiting_owner: 'Payé · confirmation en cours',
  pending: 'En attente',
  confirmed: 'Confirmée',
  refused: 'Non disponible',
  expired: 'Expirée',
  cancelled: 'Annulée',
};

/** A hold can be paid only while it is awaiting payment and not expired. */
export function canPayStay(status: string, holdExpiresAt: string | null, now: Date = new Date()): boolean {
  return status === 'awaiting_payment' && !!holdExpiresAt && new Date(holdExpiresAt).getTime() > now.getTime();
}

/** The final booking confirmation exists only after simulated payment AND owner confirmation. */
export function canHaveFinalConfirmation(stayStatus: string, paymentStatus: string | null | undefined): boolean {
  return stayStatus === 'confirmed' && paymentStatus === 'simulated_validated';
}

export function secondsLeft(holdExpiresAt: string | null, now: Date = new Date()): number {
  if (!holdExpiresAt) return 0;
  return Math.max(0, Math.floor((new Date(holdExpiresAt).getTime() - now.getTime()) / 1000));
}

// ───────── Annulation et remboursement ─────────
// Mirrors the server rule (private.cancellation_terms). The server decides; this is for display and tests.
export interface RefundTier { from_hours: number; refund_pct: number }
export const DEFAULT_REFUND_TIERS: RefundTier[] = [
  { from_hours: 48, refund_pct: 100 },
  { from_hours: 24, refund_pct: 50 },
];
export type RefundReason = 'unpaid' | 'before_confirmation' | 'policy' | 'refused';
export interface RefundTerms {
  reason: RefundReason;
  paid: number;
  service_fee: number;
  refund_pct: number;
  refund_amount: number;
  retained: number;
  hours_before?: number;
  arrival_at?: string;
  decided_at?: string;
  cancellable?: boolean;
}

export function computeRefund(input: { paid: number; serviceFee?: number; stayStatus: string; hoursBeforeArrival: number; tiers?: RefundTier[] }): RefundTerms {
  const paid = Math.max(0, Math.round(input.paid));
  const fee = Math.min(paid, Math.max(0, Math.round(input.serviceFee ?? 0)));
  const base = { paid, service_fee: fee, hours_before: input.hoursBeforeArrival };
  if (paid === 0) return { ...base, reason: 'unpaid', refund_pct: 0, refund_amount: 0, retained: 0 };
  if (input.stayStatus !== 'confirmed') return { ...base, reason: 'before_confirmation', refund_pct: 100, refund_amount: paid, retained: 0 };
  const tier = [...(input.tiers ?? DEFAULT_REFUND_TIERS)].sort((a, b) => b.from_hours - a.from_hours).find(t => input.hoursBeforeArrival >= t.from_hours);
  const pct = Math.min(100, Math.max(0, tier?.refund_pct ?? 0));
  const refund = Math.round((paid - fee) * pct / 100);
  return { ...base, reason: 'policy', refund_pct: pct, refund_amount: refund, retained: paid - refund };
}

/** Plain sentence explaining why this amount is refunded. */
export function refundExplanation(t: Pick<RefundTerms, 'reason' | 'refund_pct'>): string {
  if (t.reason === 'unpaid') return 'Aucun paiement n’a été validé : rien à rembourser.';
  if (t.reason === 'before_confirmation') return 'Réservation pas encore confirmée : remboursement intégral.';
  if (t.reason === 'refused') return 'Réservation non confirmée par SapSapHouse : remboursement intégral.';
  if (t.refund_pct >= 100) return 'Annulation à 48 h ou plus de l’arrivée : remboursement à 100 %.';
  if (t.refund_pct > 0) return `Annulation entre 48 h et 24 h avant l’arrivée : remboursement à ${t.refund_pct} %.`;
  return 'Annulation à moins de 24 h de l’arrivée : aucun remboursement.';
}
