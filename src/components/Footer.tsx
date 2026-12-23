import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Building2, MapPin, Phone, Mail, Facebook, Instagram, MessageCircle, Music2 } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { FOOTER_GROUPS, footerLinks, listPublishedPages, useSiteInfo, whatsappUrl } from '@/lib/siteContent';
import { openCookieSettings } from '@/lib/cookieConsent';

const CITIES = ['Ouagadougou', 'Bobo-Dioulasso'];
const PAYMENTS = ['Orange Money', 'Moov Money', 'Wave', 'Telecel Money'];
const linkClass = 'text-left text-sm text-muted-foreground hover:text-foreground transition-colors';

type FooterLink = { label: string; to?: string; action?: 'cookies' };
const Links = ({ links }: { links: FooterLink[] }) => (
  <ul className="space-y-2">
    {links.map(l => (
      <li key={l.label}>
        {l.action === 'cookies'
          ? <button type="button" onClick={openCookieSettings} className={linkClass}>{l.label}</button>
          : <Link to={l.to!} className={linkClass}>{l.label}</Link>}
      </li>
    ))}
  </ul>
);

const Footer = () => {
  const { data: info } = useSiteInfo();
  // Seules les pages publiées sont lues : aucun lien vers un brouillon.
  const { data: pages = [] } = useQuery({ queryKey: ['site-pages-published'], queryFn: listPublishedPages, staleTime: 5 * 60_000 });
  const groups = FOOTER_GROUPS.map(g => ({ ...g, links: footerLinks(g.key, pages) as FooterLink[] }));
  const wa = whatsappUrl(info?.whatsapp ?? '', 'Bonjour SapSapHouse,');
  const socials = [
    { label: 'Facebook', href: info?.facebook, Icon: Facebook },
    { label: 'Instagram', href: info?.instagram, Icon: Instagram },
    { label: 'TikTok', href: info?.tiktok, Icon: Music2 },
  ].filter(s => s.href);

  return (
    <footer className="bg-card border-t border-border">
      <div className="container mx-auto px-4 py-10">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center"><Building2 className="h-4 w-4 text-primary-foreground" /></div>
          <div className="leading-tight">
            <span className="text-lg font-bold text-foreground">SapSapHouse</span>
            <p className="text-xs text-muted-foreground">Logements meublés vérifiés au Burkina Faso</p>
          </div>
        </div>

        {/* Ordinateur et tablette : 4 colonnes */}
        <nav aria-label="Pied de page" className="hidden md:grid grid-cols-4 gap-8">
          {groups.map(g => (
            <div key={g.key}>
              <h2 className="text-sm font-semibold text-foreground mb-4">{g.title}</h2>
              <Links links={g.links} />
            </div>
          ))}
        </nav>
        {/* Téléphone : blocs dépliants */}
        <Accordion type="multiple" className="md:hidden border-t border-border">
          {groups.map(g => (
            <AccordionItem key={g.key} value={g.key}>
              <AccordionTrigger className="text-sm font-semibold text-foreground">{g.title}</AccordionTrigger>
              <AccordionContent><Links links={g.links} /></AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>

        <div className="mt-8 pt-6 border-t border-border grid gap-6 md:grid-cols-3 text-sm text-muted-foreground">
          <ul className="space-y-2">
            {info?.head_office && <li className="flex items-start gap-2"><MapPin className="h-4 w-4 mt-0.5 text-primary shrink-0" />{info.head_office}</li>}
            {info?.phone && <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-primary shrink-0" /><a href={`tel:${info.phone.replace(/\s/g, '')}`} className="hover:text-foreground">{info.phone}</a></li>}
            {wa && <li className="flex items-center gap-2"><MessageCircle className="h-4 w-4 text-primary shrink-0" /><a href={wa} target="_blank" rel="noopener noreferrer" className="hover:text-foreground">Écrire sur WhatsApp</a></li>}
            {info?.email && <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-primary shrink-0" /><a href={`mailto:${info.email}`} className="hover:text-foreground break-all">{info.email}</a></li>}
          </ul>
          <div className="space-y-3">
            <p><span className="font-semibold text-foreground">Villes : </span>{CITIES.join(' · ')}</p>
            <p><span className="font-semibold text-foreground">Moyens de paiement : </span>{PAYMENTS.join(' · ')}</p>
          </div>
          {socials.length > 0 && (
            <div>
              <p className="font-semibold text-foreground mb-2">Suivez-nous</p>
              <div className="flex items-center gap-3">
                {socials.map(({ label, href, Icon }) => (
                  <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label}
                    className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center text-muted-foreground hover:bg-primary hover:text-primary-foreground transition-colors">
                    <Icon className="h-4 w-4" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        <p className="mt-8 pt-6 border-t border-border text-xs text-muted-foreground">© {new Date().getFullYear()} SapSapHouse. Tous droits réservés.</p>
      </div>
    </footer>
  );
};

export default Footer;
