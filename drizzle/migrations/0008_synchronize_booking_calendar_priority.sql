CREATE OR REPLACE FUNCTION public.guard_blocked_dates_overlap()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.date_to < NEW.date_from THEN RAISE EXCEPTION 'Période invalide'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('booking:' || NEW.property_id::text));
  IF EXISTS (SELECT 1 FROM public.public_reservations r
    WHERE r.property_id=NEW.property_id::text AND public.reservation_is_active(r.status,r.hold_expires_at)
      AND r.check_in <= NEW.date_to AND r.check_out > NEW.date_from) THEN
    RAISE EXCEPTION 'Cette période contient une réservation SapSapHouse : elle ne peut pas être bloquée.';
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.get_calendar_occupancy(_property_id uuid)
RETURNS TABLE(date_from date,date_to date,state text,source_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH rules AS (SELECT COALESCE((SELECT buffer_nights + CASE WHEN same_day_turnover THEN 0 ELSE 1 END FROM public.property_calendar_rules WHERE property_id=_property_id),0) AS buffer),
  stays AS (SELECT r.* FROM public.public_reservations r WHERE r.property_id=_property_id::text AND public.reservation_is_active(r.status,r.hold_expires_at))
  SELECT r.check_in,r.check_out,CASE WHEN r.status='confirmed' THEN 'confirmed' WHEN r.status='awaiting_payment' THEN 'awaiting_payment' ELSE 'awaiting_owner' END,NULL::uuid FROM stays r WHERE r.check_out >= current_date
  UNION ALL
  SELECT r.check_in-rules.buffer,r.check_in,'cleaning',NULL::uuid FROM stays r CROSS JOIN rules WHERE rules.buffer>0 AND r.check_in>=current_date
  UNION ALL
  SELECT r.check_out,r.check_out+rules.buffer,'cleaning',NULL::uuid FROM stays r CROSS JOIN rules WHERE rules.buffer>0 AND r.check_out+rules.buffer>=current_date
  UNION ALL
  SELECT b.date_from,b.date_to+1,CASE WHEN b.reason IN ('maintenance','renovation') THEN 'maintenance' WHEN b.reason='cleaning' THEN 'cleaning' ELSE 'external' END,
    CASE WHEN public.is_property_owner(auth.uid(),_property_id) OR public.is_any_admin(auth.uid()) THEN b.id END
  FROM public.blocked_dates b WHERE b.property_id=_property_id AND b.date_to>=current_date
$$;

CREATE OR REPLACE FUNCTION public.ring_property_calendar()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE old_id text; new_id text; pid text;
BEGIN
  IF TG_OP <> 'INSERT' THEN old_id := OLD.property_id::text; END IF;
  IF TG_OP <> 'DELETE' THEN new_id := NEW.property_id::text; END IF;
  FOR pid IN SELECT DISTINCT x FROM unnest(ARRAY[old_id,new_id]) x WHERE x IS NOT NULL LOOP
    PERFORM realtime.send('{}'::jsonb,'calendar_changed','calendar:' || pid,true);
  END LOOP;
  PERFORM realtime.send('{}'::jsonb,'calendar_changed','calendar:catalog',true);
  RETURN COALESCE(NEW,OLD);
END $$;
CREATE TRIGGER calendar_reservation_changed AFTER INSERT OR DELETE OR UPDATE OF status,check_in,check_out,hold_expires_at ON public.public_reservations FOR EACH ROW EXECUTE FUNCTION public.ring_property_calendar();
CREATE TRIGGER calendar_block_changed AFTER INSERT OR DELETE OR UPDATE ON public.blocked_dates FOR EACH ROW EXECUTE FUNCTION public.ring_property_calendar();
CREATE TRIGGER calendar_rules_changed AFTER INSERT OR DELETE OR UPDATE ON public.property_calendar_rules FOR EACH ROW EXECUTE FUNCTION public.ring_property_calendar();
CREATE POLICY "Read published calendar change signals" ON realtime.messages FOR SELECT TO authenticated
USING (extension='broadcast' AND (realtime.topic()='calendar:catalog' OR EXISTS (SELECT 1 FROM public.properties p WHERE realtime.topic()='calendar:' || p.id::text AND (p.admin_status='published' OR p.owner_id=auth.uid()))));