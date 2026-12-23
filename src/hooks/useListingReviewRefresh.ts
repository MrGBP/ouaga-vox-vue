import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

/** Data-free, private per-user signals; never subscribe to full property rows. */
export function useListingReviewRefresh(refresh: () => unknown) {
  const { user } = useAuth();
  const [live, setLive] = useState(false);
  const current = useRef(refresh);
  current.current = refresh;
  useEffect(() => {
    if (!user?.id) return;
    let timer: ReturnType<typeof setTimeout>;
    let connected = false;
    const update = () => { clearTimeout(timer); timer = setTimeout(() => void current.current(), 200); };
    const channel = supabase.channel(`listing-review:${user.id}`, { config: { private: true } })
      .on('broadcast', { event: 'changed' }, update)
      .subscribe(status => {
        if (status === 'SUBSCRIBED') { setLive(true); if (connected) update(); connected = true; }
        else setLive(false);
      });
    const visible = () => { if (document.visibilityState === 'visible') update(); };
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('focus', update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener('focus', update);
      void supabase.removeChannel(channel);
    };
  }, [user?.id]);
  return live;
}
