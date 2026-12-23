import { describe, expect, it } from 'bun:test';
import { ownerTodo, upcomingArrivals, monthSummary } from './ownerDashboard.ts';

const stay = (id, status, check_in, nights = 2, total_price = 20000) => ({ id, status, check_in, check_out: check_in, nights, total_price });

describe('tableau de bord propriétaire', () => {
  it('liste d’abord les réservations à confirmer, puis les biens refusés, brouillons, messages et profil', () => {
    const todo = ownerTodo({
      props: [{ id: 'a', admin_status: 'rejected' }, { id: 'b', admin_status: 'inactive' }, { id: 'c', admin_status: 'published' }],
      stays: [stay('1', 'paid_awaiting_owner', '2030-01-10'), stay('2', 'confirmed', '2030-01-12')],
      unreadMessages: 2, momoMissing: true,
    });
    expect(todo.map(t => t.key)).toEqual(['stays', 'refused', 'drafts', 'messages', 'momo']);
    expect(todo[0].label).toBe('1 réservation payée attend votre réponse');
  });
  it('n’affiche rien quand tout est à jour', () => {
    expect(ownerTodo({ props: [{ id: 'c', admin_status: 'published' }], stays: [], unreadMessages: 0, momoMissing: false })).toEqual([]);
  });
  it('ne garde que les arrivées confirmées à venir, par date', () => {
    const list = upcomingArrivals([stay('1', 'confirmed', '2030-02-01'), stay('2', 'confirmed', '2030-01-05'), stay('3', 'confirmed', '2029-12-01'), stay('4', 'awaiting_payment', '2030-01-03')], '2030-01-01');
    expect(list.map(s => s.id)).toEqual(['2', '1']);
  });
  it('totalise les séjours confirmés du mois', () => {
    expect(monthSummary([stay('1', 'confirmed', '2030-01-05', 3, 30000), stay('2', 'confirmed', '2030-01-20', 1, 10000), stay('3', 'confirmed', '2030-02-01'), stay('4', 'refused', '2030-01-07')], '2030-01-15'))
      .toEqual({ stays: 2, nights: 4, amount: 40000 });
  });
});
