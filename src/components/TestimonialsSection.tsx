import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageSquare, CheckCircle2, Loader2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { submitContactRequest, validateContact, type ContactInput } from '@/lib/siteContent';

const field = 'w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary';

export default function TestimonialsSection() {
  const { user, loading, requireAuth } = useAuth();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<ContactInput>({ name: '', phone: '', email: '', subject: 'Avis', propertyRef: '', message: '', website: '' });
  const [errors, setErrors] = useState<Partial<Record<keyof ContactInput, string>>>({});
  const qc = useQueryClient();
  const send = useMutation({
    mutationFn: submitContactRequest,
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['contact-requests'] }); },
  });
  const start = () => {
    send.reset();
    setErrors({});
    setForm(f => ({ ...f, message: '', name: f.name || user?.user_metadata?.full_name || '', phone: f.phone || user?.user_metadata?.phone || user?.phone || '', email: user?.email || '' }));
    setOpen(true);
  };
  const set = (key: keyof ContactInput, value: string) => setForm(f => ({ ...f, [key]: value }));
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!user) { setOpen(false); requireAuth('laisser un avis.', start); return; }
    const found = validateContact(form);
    setErrors(found);
    if (Object.keys(found).length === 0) send.mutate(form);
  };

  return (
    <section aria-label="Avis de nos clients" className="container mx-auto px-4 py-10">
      <div className="rounded-2xl border border-border bg-card px-5 py-10 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/5 text-primary">
          <MessageSquare className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="text-2xl font-bold text-foreground">Avis de nos clients</h2>
        <p className="mt-3 text-sm text-muted-foreground">Les avis apparaîtront ici dès les premiers séjours.</p>
        <Button className="mt-5" disabled={loading} onClick={() => requireAuth('laisser un avis.', start)}>Laisser un avis</Button>
        {!user && <p className="mt-2 text-xs text-muted-foreground">Connectez-vous pour laisser un avis.</p>}
      </div>
      <Dialog open={open && !!user} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-xl">
          <DialogHeader>
            <DialogTitle>Laisser un avis</DialogTitle>
            <DialogDescription>Votre avis sera envoyé à l’équipe SapSapHouse avec l’objet « Avis ». Il ne sera pas publié automatiquement.</DialogDescription>
          </DialogHeader>
          {send.isSuccess ? (
            <div className="space-y-3 py-3 text-center" role="status">
              <CheckCircle2 className="mx-auto h-10 w-10 text-primary" aria-hidden="true" />
              <p className="font-semibold text-foreground">Votre avis a été envoyé à SapSapHouse.</p>
              <p className="text-sm text-muted-foreground">Référence : {send.data}</p>
              <Button onClick={() => setOpen(false)}>Fermer</Button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="space-y-4">
              <div>
                <label htmlFor="review-name" className="mb-1 block text-sm font-medium">Nom</label>
                <input id="review-name" className={field} autoComplete="name" maxLength={100} value={form.name} onChange={e => set('name', e.target.value)} />
                {errors.name && <p role="alert" className="mt-1 text-xs text-destructive">{errors.name}</p>}
              </div>
              <div>
                <label htmlFor="review-phone" className="mb-1 block text-sm font-medium">Téléphone</label>
                <input id="review-phone" type="tel" className={field} autoComplete="tel" maxLength={30} value={form.phone} onChange={e => set('phone', e.target.value)} />
                {errors.phone && <p role="alert" className="mt-1 text-xs text-destructive">{errors.phone}</p>}
              </div>
              <div>
                <label htmlFor="review-message" className="mb-1 block text-sm font-medium">Votre avis</label>
                <textarea id="review-message" className={`${field} resize-none`} rows={5} maxLength={2000} value={form.message} onChange={e => set('message', e.target.value)} aria-describedby="review-length" />
                <p id="review-length" className="mt-1 text-xs text-muted-foreground">De 10 à 2 000 caractères.</p>
                {errors.message && <p role="alert" className="mt-1 text-xs text-destructive">{errors.message}</p>}
              </div>
              {send.isError && <p role="alert" className="text-sm text-destructive">{send.error.message}</p>}
              <Button type="submit" className="w-full" disabled={send.isPending}>
                {send.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Envoi…</> : 'Envoyer mon avis'}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}