import { Handshake } from 'lucide-react';

export default function PartnersSection() {
  return (
    <section aria-label="Nos partenaires" className="container mx-auto px-4 pb-10">
      <div className="rounded-2xl border border-border bg-card px-5 py-10 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/5 text-primary">
          <Handshake className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="text-2xl font-bold text-foreground">Nos partenaires</h2>
        <p className="mx-auto mt-3 max-w-lg text-sm text-muted-foreground">
          Ils nous ont fait confiance pour leurs logements meublés.
        </p>
        {/* Les noms et logos réels seront ajoutés lorsqu’ils seront fournis. */}
      </div>
    </section>
  );
}