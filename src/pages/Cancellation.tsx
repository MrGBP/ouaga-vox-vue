import { Link } from 'react-router-dom';
import { CANCELLATION_TIERS } from '@/lib/siteContent';
import SiteLayout from '@/components/site/SiteLayout';
import WhatsAppButton from '@/components/site/WhatsAppButton';

export default function Cancellation() {
  return (
    <SiteLayout title="Remboursement et annulation" description="Barème de remboursement SapSapHouse en cas d'annulation d'une réservation." path="/remboursement-annulation">
      <div className="overflow-hidden rounded-xl border border-border">
        <table className="w-full text-sm">
          <thead className="bg-primary text-primary-foreground text-left">
            <tr><th className="p-3 font-semibold">Moment de l'annulation</th><th className="p-3 font-semibold">Remboursement</th></tr>
          </thead>
          <tbody>
            {CANCELLATION_TIERS.map(t => (
              <tr key={t.when} className="border-t border-border bg-card">
                <td className="p-3 text-foreground">{t.when}</td>
                <td className="p-3 font-semibold text-foreground">{t.refund}{t.note && <span className="block text-xs font-normal text-muted-foreground">{t.note}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-8 space-y-4 text-[15px] leading-relaxed text-muted-foreground">
        <h2 className="text-lg font-bold text-foreground">Comment ça se passe</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Vous annulez depuis « Mes séjours », dans votre compte, ou en écrivant à SapSapHouse.</li>
          <li>Le délai est calculé entre le moment de votre annulation et le jour d'arrivée prévu.</li>
          <li>Au-delà de 48 h, le montant du séjour est remboursé en totalité ; les frais de service ne sont pas remboursés.</li>
          <li>Tant que votre réservation n'est pas encore confirmée, ou si elle ne peut pas l'être, le remboursement est intégral.</li>
          <li>Après chaque annulation payée, un avis d'annulation indiquant le montant remboursé est disponible dans « Mes séjours ».</li>
          <li>En cas de non-présentation le jour de l'arrivée, aucun remboursement n'est dû.</li>
          <li>Le remboursement est versé sur le compte Mobile Money qui a servi au paiement.</li>
        </ul>
        <h2 className="pt-2 text-lg font-bold text-foreground">Une question sur votre réservation ?</h2>
        <p>Notre équipe vous répond et traite votre demande d'annulation ou de remboursement.</p>
        <div className="flex flex-wrap gap-3">
          <WhatsAppButton text="Bonjour SapSapHouse, j'ai une question sur un remboursement ou une annulation." />
          <Link to="/contact?sujet=Remboursement%20ou%20annulation" className="inline-flex h-11 items-center justify-center rounded-xl border border-border px-5 text-sm font-semibold text-foreground hover:bg-muted">Contacter le support</Link>
        </div>
      </div>
    </SiteLayout>
  );
}
