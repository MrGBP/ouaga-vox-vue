import { supabase } from '@/integrations/supabase/client';

/** Data-free authenticated broadcasts; periodic refresh also covers hold expiry. */
export function subscribeCalendarChanges(propertyId: string | null, refresh: () => void) {
  let disposed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    if (disposed) return;
    clearTimeout(timer);
    timer = setTimeout(refresh, 150);
  };
  const topic = propertyId ? `calendar:${propertyId}` : 'calendar:catalog';
  const channel = supabase.channel(topic, { config: { private: true } })
    .on('broadcast', { event: 'calendar_changed' }, schedule)
    .subscribe(status => { if (status === 'SUBSCRIBED') schedule(); });
  const visible = () => { if (document.visibilityState === 'visible') schedule(); };
  const interval = setInterval(visible, 15000);
  window.addEventListener('focus', visible);
  document.addEventListener('visibilitychange', visible);
  return () => {
    disposed = true;
    clearTimeout(timer);
    clearInterval(interval);
    window.removeEventListener('focus', visible);
    document.removeEventListener('visibilitychange', visible);
    void supabase.removeChannel(channel);
  };
}