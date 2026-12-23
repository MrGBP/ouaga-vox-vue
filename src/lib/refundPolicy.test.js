import { describe, it, expect } from 'bun:test';
import { computeRefund, refundExplanation } from './paymentLogic.ts';

describe('cancellation refund policy', () => {
  it('refunds 100 % of a confirmed stay cancelled more than 48 h before arrival', () => {
    const t = computeRefund({ paid: 30000, stayStatus: 'confirmed', hoursBeforeArrival: 72 });
    expect(t.refund_amount).toBe(30000);
    expect(t.retained).toBe(0);
  });
  it('refunds 50 % between 48 h and 24 h before arrival', () => {
    const t = computeRefund({ paid: 30000, stayStatus: 'confirmed', hoursBeforeArrival: 36 });
    expect(t.refund_pct).toBe(50);
    expect(t.refund_amount).toBe(15000);
    expect(t.retained).toBe(15000);
  });
  it('refunds nothing under 24 h before arrival', () => {
    const t = computeRefund({ paid: 30000, stayStatus: 'confirmed', hoursBeforeArrival: 23.5 });
    expect(t.refund_amount).toBe(0);
    expect(t.retained).toBe(30000);
    expect(refundExplanation(t)).toContain('aucun remboursement');
  });
  it('never refunds service fees under the policy', () => {
    const t = computeRefund({ paid: 31500, serviceFee: 1500, stayStatus: 'confirmed', hoursBeforeArrival: 72 });
    expect(t.refund_amount).toBe(30000);
  });
  it('refunds everything while the stay is not confirmed yet, whatever the delay', () => {
    const t = computeRefund({ paid: 30000, stayStatus: 'paid_awaiting_owner', hoursBeforeArrival: 2 });
    expect(t.refund_amount).toBe(30000);
    expect(t.reason).toBe('before_confirmation');
  });
  it('has nothing to refund when no payment was validated', () => {
    expect(computeRefund({ paid: 0, stayStatus: 'awaiting_payment', hoursBeforeArrival: 100 }).refund_amount).toBe(0);
  });
});
