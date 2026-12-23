import { PDFDocument, StandardFonts } from 'pdf-lib';
import type { ReceiptRow } from '@/lib/paymentsService';
import { refundExplanation } from '@/lib/paymentLogic';

const safe = (value: unknown) => String(value ?? '—').replace(/[\u202f\u00a0]/g, ' ').replace(/[^\x20-\x7e\xa0-\xff]/g, '-');
const money = (value: unknown) => `${new Intl.NumberFormat('fr-FR').format(Number(value) || 0)} FCFA`;

/** Export only immutable receipt content, never mutable property or payment rows. */
export async function buildReceiptPdf(receipt: ReceiptRow): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  pdf.setTitle(`SapSapHouse - ${receipt.receipt_number}`);
  let page = pdf.addPage([595.28, 841.89]);
  let y = 790;
  const line = (text: unknown, heading = false) => {
    const face = heading ? bold : font;
    const size = heading ? 12 : 10;
    const words = safe(text).split(' ');
    let row = '';
    const draw = () => {
      if (y < 55) { page = pdf.addPage([595.28, 841.89]); y = 790; }
      page.drawText(row, { x: 45, y, size, font: face });
      y -= 17;
    };
    for (const word of words) {
      if (row && face.widthOfTextAtSize(`${row} ${word}`, size) > 500) { draw(); row = ''; }
      row = row ? `${row} ${word}` : word;
    }
    draw();
  };
  const c = receipt.content;
  line('SapSapHouse', true);
  line(c.document_title || 'Accusé de paiement', true);
  line(c.status_label || 'JUSTIFICATIF DE PAIEMENT SIMULÉ — MODE TEST', true);
  line('Aucun argent réel reçu. Ce document ne prouve pas la réception de fonds.');
  y -= 10;
  line(`Reçu : ${receipt.receipt_number} | Version : ${receipt.version}`);
  line(`Émis le : ${new Date(receipt.issued_at).toLocaleString('fr-FR')}`);
  line(`Réservation : ${c.reservation_ref || '—'}`);
  if (receipt.correction_reason) line(`Correction : ${receipt.correction_reason}`);
  y -= 10;
  line('Logement', true);
  line(c.property_title);
  line([c.quartier, c.city].filter(Boolean).join(', '));
  line(`Client : ${c.client_name || '—'} | Téléphone : ${c.client_phone || '—'}`);
  line(`Arrivée : ${c.check_in || '—'} | Départ : ${c.check_out || '—'} | Durée : ${c.nights ?? '—'} nuit(s)`);
  y -= 10;
  line('Détail du prix', true);
  for (const night of c.price_detail?.detail ?? []) line(`${night.date}${night.label ? ` - ${night.label}` : ''} : ${money(night.price)}`);
  line(`Sous-total : ${money(c.subtotal)}`);
  if (Number(c.discount)) line(`Réduction : ${money(c.discount)}`);
  line(`Montant total : ${money(c.total)}`, true);
  y -= 10;
  line('Paiement (simulation)', true);
  line(`Opérateur : ${c.operator_name || c.operator || '—'}`);
  line(`Numéro de réception : ${c.receiver_number || '—'}`);
  line(`Référence de transaction : ${c.transaction_ref || '—'}`);
  line(`Simulation validée le : ${c.payment_validated_at || '—'}`);
  if (receipt.kind === 'cancellation') {
    y -= 10;
    line('Annulation et remboursement (simulation)', true);
    if (c.refund) line(refundExplanation(c.refund));
    line(`Montant payé : ${money(c.refund?.paid ?? c.total)}`);
    if (Number(c.refund?.retained) > 0) line(`Montant conservé : ${money(c.refund.retained)}`);
    line(`Montant remboursé : ${money(c.refund_amount)}`, true);
    line(`Annulation enregistrée le : ${c.refund?.decided_at || '—'}`);
    line(`Remboursement simulé le : ${c.refunded_at || 'Sans objet'}`);
  } else if (receipt.kind === 'payment_ack') line('Cet accusé ne confirme pas le séjour. Confirmation de SapSapHouse encore nécessaire.');
  else line(`Confirmé par SapSapHouse le : ${c.owner_confirmed_at || '—'}`);
  y -= 10;
  line('SapSapHouse - sapsaphouse.com - Document non modifiable');
  return pdf.save();
}