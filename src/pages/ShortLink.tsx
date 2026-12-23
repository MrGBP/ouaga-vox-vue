import { Navigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { normalizeRefCode } from '@/lib/listingTitle';
import NotFound from './NotFound';

/** Lien court /b/BN-1024 → fiche du bien. */
export default function ShortLink() {
  const { ref } = useParams();
  const code = normalizeRefCode(ref);
  const { data, isLoading, isError } = useQuery({
    queryKey: ['short-link', code],
    enabled: !!code,
    queryFn: async () => {
      const { data, error } = await supabase.from('properties').select('id').eq('ref_code', code!).maybeSingle();
      if (error) throw error;
      return data?.id ?? null;
    },
  });
  if (!code) return <NotFound />;
  if (isLoading) return <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">Ouverture du logement…</div>;
  if (isError || !data) return <NotFound />;
  return <Navigate to={`/bien/${data}`} replace />;
}
