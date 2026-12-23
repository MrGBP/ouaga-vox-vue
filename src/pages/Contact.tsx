import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CONTACT_SUBJECTS, submitContactRequest, validateContact, useSiteInfo, type ContactInput } from '@/lib/siteContent';
import SiteLayout from '@/components/site/SiteLayout';
import WhatsAppButton from '@/components/site/WhatsAppButton';

const field = 'w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary';

export default function Contact() {
  const [params] = useSearchParams();
  const { data: info } = useSiteInfo();
  const wanted = params.get('sujet') ?? '';
  const [form, setForm] = useState<ContactInput>({
    name: '', phone: '', email: '', message: '', website: '',
    subject: (CONTACT_SUBJECTS as readonly string[]).includes(wanted) ? wanted : '',
    propertyRef: (params.get('ref') ?? '').slice(0, 20),
  });
  const [errors, setErrors] = useState<Partial<Record<keyof ContactInput, string>>>({});
  const set = (k: keyof ContactInput, v: string) => setForm(f => ({ ...f, [k]: v }));
  const send = useMutation({ mutationFn: submitContactRequest });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const found = validateContact(form);
    setErrors(found);
    if (Object.keys(found).length === 0) send.mutate(form);
  };
  const err = (k: keyof ContactInput) => errors[k] && <p role="alert" className="mt-1 text-xs text-destructive">{errors[k]}</p>;

  return (
    <SiteLayout title="Contact" description="Écrivez à SapSapHouse : réservation, paiement, remboursement ou publication d'un bien." path="/contact">
      {send.isSuccess ? (
        <div className="rounded-xl border border-border bg-card p-6 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-primary" />
          <h2 className="mt-3 text-lg font-bold text-foreground">Votre demande est enregistrée</h2>
          <p className="mt-1 text-sm text-muted-foreground">Numéro de demande</p>
          <p className="font-mono text-2xl font-bold text-primary">{send.data}</p>
          <p className="mt-3 text-sm text-muted-foreground">Gardez ce numéro : il nous permet de retrouver votre demande. Notre équipe vous recontacte au numéro indiqué.</p>
          <WhatsAppButton className="mt-5" text={`Bonjour SapSapHouse, je vous écris au sujet de ma demande ${send.data}.`} />
        </div>
      ) : (
        <div className="grid gap-8 md:grid-cols-[1fr_260px]">
          <form onSubmit={submit} noValidate className="space-y-4">
            <div>
              <label htmlFor="c-name" className="mb-1 block text-sm font-medium text-foreground">Nom *</label>
              <input id="c-name" className={field} value={form.name} maxLength={100} autoComplete="name" onChange={e => set('name', e.target.value)} />
              {err('name')}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="c-phone" className="mb-1 block text-sm font-medium text-foreground">Téléphone *</label>
                <input id="c-phone" type="tel" className={field} value={form.phone} maxLength={30} autoComplete="tel" placeholder="+226 70 00 00 00" onChange={e => set('phone', e.target.value)} />
                {err('phone')}
              </div>
              <div>
                <label htmlFor="c-email" className="mb-1 block text-sm font-medium text-foreground">E-mail (facultatif)</label>
                <input id="c-email" type="email" className={field} value={form.email} maxLength={255} autoComplete="email" onChange={e => set('email', e.target.value)} />
                {err('email')}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label id="c-subject-label" className="mb-1 block text-sm font-medium text-foreground">Sujet *</label>
                <Select value={form.subject} onValueChange={v => set('subject', v)}>
                  <SelectTrigger aria-labelledby="c-subject-label" className="h-[42px]"><SelectValue placeholder="Choisir un sujet" /></SelectTrigger>
                  <SelectContent>{CONTACT_SUBJECTS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
                {err('subject')}
              </div>
              <div>
                <label htmlFor="c-ref" className="mb-1 block text-sm font-medium text-foreground">Référence du bien (facultatif)</label>
                <input id="c-ref" className={field} value={form.propertyRef} maxLength={20} placeholder="BN-1024" onChange={e => set('propertyRef', e.target.value)} />
              </div>
            </div>
            <div>
              <label htmlFor="c-message" className="mb-1 block text-sm font-medium text-foreground">Message *</label>
              <textarea id="c-message" rows={5} className={`${field} resize-none`} value={form.message} maxLength={2000} onChange={e => set('message', e.target.value)} />
              {err('message')}
            </div>
            {/* Champ invisible : seuls les envois automatiques le remplissent. */}
            <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label>Site web<input tabIndex={-1} autoComplete="off" value={form.website} onChange={e => set('website', e.target.value)} /></label>
            </div>
            {send.isError && <p role="alert" className="text-sm text-destructive">{(send.error as Error).message}</p>}
            <Button type="submit" disabled={send.isPending} className="h-11 w-full sm:w-auto px-8">
              {send.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Envoi…</> : 'Envoyer ma demande'}
            </Button>
          </form>
          <aside className="space-y-3 rounded-xl border border-border bg-card p-4 text-sm h-fit">
            <p className="font-semibold text-foreground">Réponse plus rapide</p>
            <WhatsAppButton className="w-full" />
            {info?.phone && <p className="text-muted-foreground">Téléphone : <a href={`tel:${info.phone.replace(/\s/g, '')}`} className="font-semibold text-foreground">{info.phone}</a></p>}
            {info?.email && <p className="text-muted-foreground break-all">E-mail : <a href={`mailto:${info.email}`} className="font-semibold text-foreground">{info.email}</a></p>}
            {info?.head_office && <p className="text-muted-foreground">{info.head_office}</p>}
          </aside>
        </div>
      )}
    </SiteLayout>
  );
}
