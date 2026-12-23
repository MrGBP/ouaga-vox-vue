
-- ============ LOT 3 : chambres ============
ALTER TABLE public.properties
  ADD COLUMN parent_id uuid REFERENCES public.properties(id) ON DELETE CASCADE,
  ADD COLUMN rental_mode text NOT NULL DEFAULT 'entire',
  ADD COLUMN listed boolean NOT NULL DEFAULT true;
ALTER TABLE public.properties ADD CONSTRAINT properties_rental_mode_check CHECK (rental_mode IN ('entire','rooms','both'));
CREATE INDEX idx_properties_parent ON public.properties(parent_id) WHERE parent_id IS NOT NULL;

CREATE OR REPLACE FUNCTION private.property_family(_id uuid) RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _id WHERE _id IS NOT NULL
  UNION SELECT parent_id FROM public.properties WHERE id = _id AND parent_id IS NOT NULL
  UNION SELECT id FROM public.properties WHERE parent_id = _id
$$;
CREATE OR REPLACE FUNCTION private.property_root(_id uuid) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce((SELECT coalesce(parent_id, id) FROM public.properties WHERE id = _id), _id)
$$;

CREATE OR REPLACE FUNCTION public.set_property_ref_code() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _pref text; _letter text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.parent_id IS NOT NULL THEN
      SELECT ref_code INTO _pref FROM public.properties WHERE id = NEW.parent_id;
      SELECT chr(64 + g) INTO _letter FROM generate_series(1, 26) g
        WHERE NOT EXISTS (SELECT 1 FROM public.properties WHERE ref_code = _pref || '-' || chr(64 + g))
        ORDER BY g LIMIT 1;
      IF _pref IS NULL OR _letter IS NULL THEN RAISE EXCEPTION 'Nombre maximal de chambres atteint pour ce logement'; END IF;
      NEW.ref_code := _pref || '-' || _letter;
    ELSE
      NEW.ref_code := 'BN-' || nextval('public.property_ref_seq');
    END IF;
  ELSE
    NEW.ref_code := OLD.ref_code;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.inherit_room_from_home() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE h public.properties;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.parent_id IS DISTINCT FROM OLD.parent_id THEN
    RAISE EXCEPTION 'Le rattachement d''une chambre à son logement ne peut pas être modifié';
  END IF;
  IF NEW.parent_id IS NULL THEN
    NEW.listed := NEW.rental_mode IN ('entire','both');
    RETURN NEW;
  END IF;
  SELECT * INTO h FROM public.properties WHERE id = NEW.parent_id;
  IF NOT FOUND OR h.parent_id IS NOT NULL THEN RAISE EXCEPTION 'Logement principal introuvable'; END IF;
  NEW.owner_id := h.owner_id; NEW.country_code := h.country_code; NEW.city := h.city; NEW.quartier := h.quartier;
  NEW.address := h.address; NEW.latitude := h.latitude; NEW.longitude := h.longitude;
  NEW.type := 'chambre_meublee'; NEW.furnished := true; NEW.bedrooms := 1; NEW.rental_mode := 'entire';
  NEW.features := coalesce(NEW.features, '{}'::jsonb) || jsonb_build_object('__rent_mode','nuit','__home_type',h.type,'__home_bedrooms',h.bedrooms);
  NEW.listed := h.rental_mode IN ('rooms','both');
  IF TG_OP = 'INSERT' AND h.admin_status = 'inactive' THEN NEW.admin_status := 'inactive'; END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.inherit_room_from_home() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_room_inherit BEFORE INSERT OR UPDATE ON public.properties
  FOR EACH ROW EXECUTE FUNCTION public.inherit_room_from_home();

CREATE OR REPLACE FUNCTION public.guard_listing_review() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE changed boolean; authorized boolean := coalesce(current_setting('app.listing_decision',true),'')='on';
  skip text[] := ARRAY['admin_status','status','available','updated_at','created_at','view_count','favorite_count','reviewed_at','reviewed_by','published_at','owner_updated_at','last_correction_note','last_correction_at','correction_round','ref_code','listed'];
BEGIN
 IF TG_OP='INSERT' THEN
   NEW.admin_status := CASE WHEN NEW.admin_status='inactive' THEN 'inactive'::public.property_admin_status ELSE 'pending'::public.property_admin_status END;
   NEW.published_at:=NULL; NEW.reviewed_at:=NULL; NEW.reviewed_by:=NULL;
   RETURN NEW;
 END IF;
 changed := (to_jsonb(NEW) - skip) IS DISTINCT FROM (to_jsonb(OLD) - skip);
 IF changed THEN
   NEW.admin_status := CASE WHEN OLD.admin_status='inactive' AND NEW.admin_status='inactive' THEN 'inactive'::public.property_admin_status ELSE 'pending'::public.property_admin_status END;
   NEW.owner_updated_at:=now(); NEW.reviewed_at:=NULL; NEW.reviewed_by:=NULL;
 END IF;
 IF NOT authorized THEN
   NEW.last_correction_note:=OLD.last_correction_note; NEW.last_correction_at:=OLD.last_correction_at; NEW.correction_round:=OLD.correction_round;
   NEW.published_at:=OLD.published_at;
   IF NOT changed THEN NEW.reviewed_at:=OLD.reviewed_at; NEW.reviewed_by:=OLD.reviewed_by; END IF;
   IF NEW.admin_status IS DISTINCT FROM OLD.admin_status AND NEW.admin_status IN ('published','rejected','reviewing','corrections','rented') THEN
     RAISE EXCEPTION 'Révision obligatoire : utilisez la décision de validation avant publication.';
   END IF;
 END IF;
 IF NEW.admin_status IN ('reviewing','corrections','rented') THEN RAISE EXCEPTION 'Statut non autorisé'; END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.sync_rooms_with_home() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE prev text := coalesce(current_setting('app.listing_decision',true),'');
  cascading boolean := coalesce(current_setting('app.room_cascade',true),'')='on';
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.parent_id IS NOT NULL THEN
      UPDATE public.properties SET admin_status = CASE WHEN admin_status='inactive' THEN admin_status ELSE 'pending'::public.property_admin_status END,
        owner_updated_at = now(), reviewed_at = NULL, reviewed_by = NULL WHERE id = OLD.parent_id;
    END IF;
    RETURN OLD;
  END IF;
  IF NEW.parent_id IS NULL THEN
    IF TG_OP = 'UPDATE' AND (NEW.admin_status IS DISTINCT FROM OLD.admin_status OR NEW.rental_mode IS DISTINCT FROM OLD.rental_mode
        OR NEW.quartier IS DISTINCT FROM OLD.quartier OR NEW.address IS DISTINCT FROM OLD.address OR NEW.city IS DISTINCT FROM OLD.city
        OR NEW.latitude IS DISTINCT FROM OLD.latitude OR NEW.longitude IS DISTINCT FROM OLD.longitude
        OR NEW.owner_id IS DISTINCT FROM OLD.owner_id OR NEW.country_code IS DISTINCT FROM OLD.country_code
        OR NEW.type IS DISTINCT FROM OLD.type OR NEW.bedrooms IS DISTINCT FROM OLD.bedrooms)
       AND EXISTS (SELECT 1 FROM public.properties WHERE parent_id = NEW.id) THEN
      PERFORM set_config('app.listing_decision','on',true);
      PERFORM set_config('app.room_cascade','on',true);
      UPDATE public.properties c SET admin_status = NEW.admin_status, published_at = NEW.published_at, reviewed_at = NEW.reviewed_at,
        reviewed_by = NEW.reviewed_by, last_correction_note = NEW.last_correction_note, last_correction_at = NEW.last_correction_at
        WHERE c.parent_id = NEW.id;
      -- content inherited by the rooms may have sent them back to review: realign them with the home
      UPDATE public.properties c SET admin_status = NEW.admin_status, published_at = NEW.published_at, reviewed_at = NEW.reviewed_at, reviewed_by = NEW.reviewed_by
        WHERE c.parent_id = NEW.id AND c.admin_status IS DISTINCT FROM NEW.admin_status;
      PERFORM set_config('app.room_cascade','',true);
      PERFORM set_config('app.listing_decision',prev,true);
    END IF;
  ELSIF NOT cascading THEN
    IF TG_OP = 'INSERT' OR NEW.owner_updated_at IS DISTINCT FROM OLD.owner_updated_at
       OR (NEW.admin_status = 'pending' AND OLD.admin_status IS DISTINCT FROM 'pending') THEN
      UPDATE public.properties SET admin_status = CASE WHEN admin_status='inactive' THEN admin_status ELSE 'pending'::public.property_admin_status END,
        owner_updated_at = now(), reviewed_at = NULL, reviewed_by = NULL WHERE id = NEW.parent_id;
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.sync_rooms_with_home() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_sync_rooms_with_home AFTER INSERT OR UPDATE OR DELETE ON public.properties
  FOR EACH ROW EXECUTE FUNCTION public.sync_rooms_with_home();

CREATE OR REPLACE FUNCTION public.record_listing_review() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF TG_OP='INSERT' OR NEW.admin_status IS DISTINCT FROM OLD.admin_status OR NEW.owner_updated_at IS DISTINCT FROM OLD.owner_updated_at THEN
   INSERT INTO public.property_review_history(property_id,actor_id,action,previous_status,next_status,note)
   VALUES (NEW.id,auth.uid(),CASE WHEN TG_OP='INSERT' THEN 'creation' WHEN NEW.admin_status='published' THEN 'publication' WHEN NEW.admin_status='rejected' THEN 'refus' WHEN NEW.admin_status='paused' THEN 'masquage' ELSE 'soumission' END,CASE WHEN TG_OP='UPDATE' THEN OLD.admin_status::text END,NEW.admin_status::text,CASE WHEN NEW.admin_status='rejected' THEN NEW.last_correction_note END);
   IF NEW.parent_id IS NULL AND NEW.admin_status='pending' AND (TG_OP='INSERT' OR OLD.admin_status IS DISTINCT FROM 'pending') THEN
     INSERT INTO public.notifications(user_id,type,title,body,data,link)
     SELECT DISTINCT user_id,'property_review_required','Bien à vérifier',coalesce(NEW.ref_code,'')||' · '||NEW.title,jsonb_build_object('property_id',NEW.id),CASE WHEN role='admin' THEN '/admin/moderation' ELSE '/proprietaire/validation' END FROM public.user_roles WHERE role IN ('admin','agent');
   END IF;
 END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.notify_owner_on_admin_status_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.admin_status IS DISTINCT FROM OLD.admin_status AND NEW.owner_id IS NOT NULL AND NEW.parent_id IS NULL THEN
    INSERT INTO public.notifications(user_id, type, title, body, data)
    VALUES (
      NEW.owner_id,
      CASE NEW.admin_status::text WHEN 'published' THEN 'property_published' WHEN 'corrections' THEN 'property_correction' WHEN 'rejected' THEN 'property_rejected' ELSE 'property_status_change' END,
      CASE NEW.admin_status::text WHEN 'published' THEN 'Votre bien est en ligne 🎉' WHEN 'corrections' THEN 'Corrections demandées' WHEN 'rejected' THEN 'Bien refusé' WHEN 'paused' THEN 'Bien mis en pause' ELSE 'Statut mis à jour' END,
      'Bien « ' || COALESCE(NEW.title,'') || ' » : ' || NEW.admin_status::text,
      jsonb_build_object('property_id', NEW.id, 'status', NEW.admin_status::text)
    );
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.trg_detect_property_duplicates() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.parent_id IS NOT NULL THEN RETURN NEW; END IF;
  IF NEW.admin_status IN ('rejected', 'inactive') THEN
    UPDATE public.property_duplicate_alerts SET status = 'closed', decided_at = now()
     WHERE status = 'open' AND (property_id = NEW.id OR duplicate_of = NEW.id);
  ELSE
    PERFORM private.detect_property_duplicates(NEW.id);
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.staff_review_property(_id uuid, _decision text, _note text DEFAULT NULL::text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid:=auth.uid(); is_admin boolean; cur public.properties; n text:=nullif(trim(coalesce(_note,'')),''); decision text; previous_flag text:=coalesce(current_setting('app.listing_decision',true),''); root uuid := private.property_root(_id);
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Connexion requise'; END IF;
 is_admin:=private.has_role(uid,'admin');
 IF NOT (is_admin OR private.has_role(uid,'agent')) THEN RAISE EXCEPTION 'Accès refusé'; END IF;
 decision:=CASE WHEN _decision='corrections' THEN 'rejected' WHEN _decision='reviewing' THEN 'pending' WHEN _decision='rented' THEN 'paused' ELSE _decision END;
 IF decision NOT IN ('published','rejected','pending','paused','inactive') THEN RAISE EXCEPTION 'Décision invalide'; END IF;
 IF decision='rejected' AND n IS NULL THEN RAISE EXCEPTION 'Un motif est requis'; END IF;
 SELECT * INTO cur FROM public.properties WHERE id=root FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Bien introuvable'; END IF;
 IF NOT is_admin AND (cur.admin_status<>'pending' OR decision NOT IN ('published','rejected')) THEN RAISE EXCEPTION 'Ce bien n’est pas en attente de validation'; END IF;
 IF decision='published' THEN
   IF cur.admin_status NOT IN ('pending','paused') THEN RAISE EXCEPTION 'Soumettez le bien à révision avant publication'; END IF;
   IF cur.status='rented' THEN RAISE EXCEPTION 'Un bien loué ne peut pas être publié'; END IF;
   IF nullif(trim(cur.title),'') IS NULL OR nullif(trim(cur.quartier),'') IS NULL OR cur.price<=0 THEN RAISE EXCEPTION 'Vérifiez le titre, le quartier et le prix avant publication'; END IF;
   IF cur.rental_mode <> 'entire' THEN
     IF NOT EXISTS (SELECT 1 FROM public.properties WHERE parent_id=root) THEN RAISE EXCEPTION 'Ce logement se loue par chambre : ajoutez au moins une chambre avant publication'; END IF;
     IF EXISTS (SELECT 1 FROM public.properties WHERE parent_id=root AND (price<=0 OR nullif(trim(title),'') IS NULL)) THEN RAISE EXCEPTION 'Chaque chambre doit avoir un nom et un prix avant publication'; END IF;
   END IF;
 END IF;
 PERFORM set_config('app.listing_decision','on',true);
 UPDATE public.properties SET admin_status=decision::public.property_admin_status, reviewed_at=now(), reviewed_by=uid,
 published_at=CASE WHEN decision='published' THEN now() ELSE published_at END,
 last_correction_note=CASE WHEN decision='rejected' THEN n ELSE last_correction_note END,
 last_correction_at=CASE WHEN decision='rejected' THEN now() ELSE last_correction_at END,
 correction_round=correction_round+CASE WHEN decision='rejected' THEN 1 ELSE 0 END WHERE id=root;
 PERFORM set_config('app.listing_decision',previous_flag,true);
END $$;

-- ============ LOT 5 : profil hôte, règles, forfaits ============
CREATE TABLE public.host_profiles (
  user_id uuid PRIMARY KEY,
  quality text NOT NULL DEFAULT 'owner' CHECK (quality IN ('owner','manager')),
  momo_operator text CHECK (momo_operator IN ('orange','moov')),
  momo_number text,
  default_min_nights integer NOT NULL DEFAULT 1 CHECK (default_min_nights BETWEEN 1 AND 90),
  default_check_in time NOT NULL DEFAULT '14:00',
  default_check_out time NOT NULL DEFAULT '11:00',
  house_rules text,
  hourly_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.host_profiles TO authenticated;
GRANT ALL ON public.host_profiles TO service_role;
ALTER TABLE public.host_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Hosts read own host profile" ON public.host_profiles FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_any_admin(auth.uid()));
CREATE POLICY "Hosts create own host profile" ON public.host_profiles FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Hosts update own host profile" ON public.host_profiles FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Admins manage host profiles" ON public.host_profiles FOR ALL TO authenticated USING (private.has_role(auth.uid(),'admin')) WITH CHECK (private.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.guard_host_profile() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE is_admin boolean := auth.uid() IS NULL OR private.has_role(auth.uid(),'admin');
BEGIN
  IF NOT is_admin THEN
    NEW.hourly_enabled := CASE WHEN TG_OP='UPDATE' THEN OLD.hourly_enabled ELSE false END;
  END IF;
  NEW.momo_number := nullif(regexp_replace(coalesce(NEW.momo_number,''),'\s','','g'),'');
  IF NEW.momo_number IS NOT NULL AND length(regexp_replace(NEW.momo_number,'\D','','g')) < 8 THEN RAISE EXCEPTION 'Numéro Mobile Money invalide'; END IF;
  IF NEW.momo_number IS NOT NULL AND NEW.momo_operator IS NULL THEN RAISE EXCEPTION 'Choisissez l''opérateur Mobile Money'; END IF;
  NEW.house_rules := nullif(trim(coalesce(NEW.house_rules,'')),'');
  IF length(coalesce(NEW.house_rules,'')) > 2000 THEN RAISE EXCEPTION 'Règlement trop long (2000 caractères maximum)'; END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.guard_host_profile() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_guard_host_profile BEFORE INSERT OR UPDATE ON public.host_profiles FOR EACH ROW EXECUTE FUNCTION public.guard_host_profile();

ALTER TABLE public.property_calendar_rules
  ADD COLUMN min_nights integer NOT NULL DEFAULT 1,
  ADD COLUMN house_rules text,
  ADD COLUMN custom_rules boolean NOT NULL DEFAULT false;
ALTER TABLE public.property_calendar_rules ADD CONSTRAINT property_calendar_rules_min_nights_check CHECK (min_nights BETWEEN 1 AND 90);

CREATE OR REPLACE FUNCTION public.get_stay_rules(_property_id uuid)
RETURNS TABLE(min_nights integer, check_in_time time, check_out_time time, house_rules text, custom boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT
    CASE WHEN r.property_id IS NOT NULL THEN r.min_nights ELSE coalesce(h.default_min_nights, 1) END,
    CASE WHEN r.property_id IS NOT NULL THEN r.check_in_time ELSE coalesce(h.default_check_in, '14:00'::time) END,
    CASE WHEN r.property_id IS NOT NULL THEN r.check_out_time ELSE coalesce(h.default_check_out, '11:00'::time) END,
    CASE WHEN r.property_id IS NOT NULL THEN nullif(trim(coalesce(r.house_rules,'')),'') ELSE h.house_rules END,
    r.property_id IS NOT NULL
  FROM public.properties p
  LEFT JOIN LATERAL (
    SELECT cr.* FROM public.property_calendar_rules cr
    WHERE cr.property_id IN (p.id, p.parent_id) AND cr.custom_rules
    ORDER BY (cr.property_id = p.id) DESC LIMIT 1
  ) r ON true
  LEFT JOIN public.host_profiles h ON h.user_id = p.owner_id
  WHERE p.id = _property_id
    AND (p.admin_status = 'published' OR p.owner_id = auth.uid() OR public.is_any_admin(auth.uid()) OR private.has_role(auth.uid(),'agent'))
$$;
REVOKE EXECUTE ON FUNCTION public.get_stay_rules(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_stay_rules(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.alert_house_rules_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF nullif(trim(coalesce(NEW.house_rules,'')),'') IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.house_rules IS DISTINCT FROM OLD.house_rules) THEN
    PERFORM public.notify_admins('owners','house_rules_changed','Règlement de la maison modifié',
      left(NEW.house_rules, 180), 'normal',
      CASE WHEN TG_TABLE_NAME='host_profiles' THEN 'host' ELSE 'property' END,
      CASE WHEN TG_TABLE_NAME='host_profiles' THEN (to_jsonb(NEW)->>'user_id') ELSE (to_jsonb(NEW)->>'property_id') END,
      '/admin/users', '{}'::jsonb);
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.alert_house_rules_change() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_alert_host_rules AFTER INSERT OR UPDATE OF house_rules ON public.host_profiles FOR EACH ROW EXECUTE FUNCTION public.alert_house_rules_change();
CREATE TRIGGER trg_alert_property_rules AFTER INSERT OR UPDATE OF house_rules ON public.property_calendar_rules FOR EACH ROW EXECUTE FUNCTION public.alert_house_rules_change();

CREATE TABLE public.property_hourly_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  hours integer NOT NULL CHECK (hours BETWEEN 1 AND 23),
  price integer NOT NULL CHECK (price > 0),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (property_id, hours)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.property_hourly_packages TO authenticated;
GRANT ALL ON public.property_hourly_packages TO service_role;
ALTER TABLE public.property_hourly_packages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners and staff read hourly packages" ON public.property_hourly_packages FOR SELECT TO authenticated
  USING (public.is_property_owner(auth.uid(), property_id) OR public.is_any_admin(auth.uid()) OR private.has_role(auth.uid(),'agent'));
CREATE POLICY "Enabled owners add hourly packages" ON public.property_hourly_packages FOR INSERT TO authenticated
  WITH CHECK (public.is_property_owner(auth.uid(), property_id) AND EXISTS (SELECT 1 FROM public.host_profiles hp WHERE hp.user_id = auth.uid() AND hp.hourly_enabled));
CREATE POLICY "Enabled owners edit hourly packages" ON public.property_hourly_packages FOR UPDATE TO authenticated
  USING (public.is_property_owner(auth.uid(), property_id) AND EXISTS (SELECT 1 FROM public.host_profiles hp WHERE hp.user_id = auth.uid() AND hp.hourly_enabled))
  WITH CHECK (public.is_property_owner(auth.uid(), property_id));
CREATE POLICY "Owners remove hourly packages" ON public.property_hourly_packages FOR DELETE TO authenticated
  USING (public.is_property_owner(auth.uid(), property_id));
CREATE POLICY "Admins manage hourly packages" ON public.property_hourly_packages FOR ALL TO authenticated
  USING (private.has_role(auth.uid(),'admin')) WITH CHECK (private.has_role(auth.uid(),'admin'));
CREATE TRIGGER trg_hourly_packages_updated_at BEFORE UPDATE ON public.property_hourly_packages FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_revise_listing_hourly AFTER INSERT OR UPDATE OR DELETE ON public.property_hourly_packages FOR EACH ROW EXECUTE FUNCTION public.revise_listing_related_content();

CREATE OR REPLACE FUNCTION public.get_hourly_packages(_property_id uuid)
RETURNS TABLE(id uuid, hours integer, price integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT k.id, k.hours, k.price FROM public.property_hourly_packages k
  JOIN public.properties p ON p.id = k.property_id
  JOIN public.host_profiles h ON h.user_id = p.owner_id AND h.hourly_enabled
  WHERE k.property_id = _property_id AND k.active AND p.admin_status = 'published' AND p.listed AND p.status IS DISTINCT FROM 'rented'
  ORDER BY k.hours
$$;
REVOKE EXECUTE ON FUNCTION public.get_hourly_packages(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_hourly_packages(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_host_hourly(_user uuid, _enabled boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Accès refusé'; END IF;
  INSERT INTO public.host_profiles(user_id, hourly_enabled) VALUES (_user, _enabled)
  ON CONFLICT (user_id) DO UPDATE SET hourly_enabled = EXCLUDED.hourly_enabled;
  INSERT INTO public.notifications(user_id, type, title, body, link)
  VALUES (_user, 'hourly_packages', CASE WHEN _enabled THEN 'Forfaits à l''heure activés' ELSE 'Forfaits à l''heure désactivés' END,
    CASE WHEN _enabled THEN 'Vous pouvez proposer des forfaits à l''heure sur vos biens.' ELSE 'Vos forfaits à l''heure ne sont plus proposés.' END, '/proprietaire/profil');
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_set_host_hourly(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_host_hourly(uuid, boolean) TO authenticated;

-- ============ disponibilités croisées ============
CREATE OR REPLACE FUNCTION public.check_availability(_property_id uuid, _check_in date, _check_out date, _ignore uuid DEFAULT NULL::uuid) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _buf int := 0; _same boolean := true;
BEGIN
  IF _check_out <= _check_in OR _check_in < current_date THEN RETURN false; END IF;
  SELECT buffer_nights, same_day_turnover INTO _buf, _same FROM public.property_calendar_rules WHERE property_id=_property_id;
  _buf := COALESCE(_buf,0) + CASE WHEN COALESCE(_same,true) THEN 0 ELSE 1 END;
  IF EXISTS (
    SELECT 1 FROM public.public_reservations r
    WHERE r.property_id IN (SELECT f::text FROM private.property_family(_property_id) f) AND (_ignore IS NULL OR r.id <> _ignore)
      AND public.reservation_is_active(r.status, r.hold_expires_at)
      AND r.check_in < _check_out + _buf AND (r.check_out + _buf) > _check_in
  ) THEN RETURN false; END IF;
  IF EXISTS (
    SELECT 1 FROM public.blocked_dates b
    WHERE b.property_id IN (SELECT private.property_family(_property_id)) AND b.date_from < _check_out AND b.date_to >= _check_in
  ) THEN RETURN false; END IF;
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.available_property_ids(_check_in date, _check_out date) RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id FROM public.properties p
  WHERE p.admin_status='published' AND p.listed AND p.status IS DISTINCT FROM 'rented'
    AND public.check_availability(p.id, _check_in, _check_out)
$$;

CREATE OR REPLACE FUNCTION public.suggest_alternatives(_property_id uuid, _check_in date, _check_out date, _limit integer DEFAULT 3)
RETURNS TABLE(id uuid, title text, quartier text, city text, price numeric, image text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH ref AS (SELECT city,quartier,country_code,price FROM public.properties WHERE id=_property_id)
  SELECT p.id,p.title,p.quartier,p.city,p.price,(p.images)[1]
  FROM public.properties p,ref
  WHERE p.id NOT IN (SELECT private.property_family(_property_id)) AND p.admin_status='published' AND p.listed AND p.status IS DISTINCT FROM 'rented' AND p.available IS DISTINCT FROM false
    AND p.country_code=ref.country_code
    AND p.type NOT IN ('bureau','commerce','local_commercial','terrain')
    AND (p.furnished OR p.type IN ('villa_meublee','appartement_meuble','studio','chambre_meublee','maison_meublee'))
    AND public.check_availability(p.id,_check_in,_check_out)
  ORDER BY (p.quartier=ref.quartier) DESC,(p.city IS NOT DISTINCT FROM ref.city) DESC,abs(p.price-ref.price) ASC
  LIMIT GREATEST(1,LEAST(_limit,10))
$$;

CREATE OR REPLACE FUNCTION public.get_reserved_dates(_property_id text) RETURNS TABLE(check_in date, check_out date)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT r.check_in, r.check_out FROM public.public_reservations r
  WHERE (r.property_id = _property_id OR r.property_id IN (
      SELECT f::text FROM private.property_family(CASE WHEN _property_id ~* '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$' THEN _property_id::uuid END) f))
    AND public.reservation_is_active(r.status, r.hold_expires_at)
$$;

CREATE OR REPLACE FUNCTION public.get_calendar_occupancy(_property_id uuid)
RETURNS TABLE(date_from date, date_to date, state text, source_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH rules AS (SELECT COALESCE((SELECT buffer_nights + CASE WHEN same_day_turnover THEN 0 ELSE 1 END FROM public.property_calendar_rules WHERE property_id=_property_id),0) AS buffer),
  fam AS (SELECT private.property_family(_property_id) AS id),
  stays AS (SELECT r.* FROM public.public_reservations r WHERE r.property_id IN (SELECT id::text FROM fam) AND public.reservation_is_active(r.status,r.hold_expires_at))
  SELECT r.check_in,r.check_out,CASE WHEN r.status='confirmed' THEN 'confirmed' WHEN r.status='awaiting_payment' THEN 'awaiting_payment' ELSE 'awaiting_owner' END,NULL::uuid FROM stays r WHERE r.check_out >= current_date
  UNION ALL
  SELECT r.check_in-rules.buffer,r.check_in,'cleaning',NULL::uuid FROM stays r CROSS JOIN rules WHERE rules.buffer>0 AND r.check_in>=current_date
  UNION ALL
  SELECT r.check_out,r.check_out+rules.buffer,'cleaning',NULL::uuid FROM stays r CROSS JOIN rules WHERE rules.buffer>0 AND r.check_out+rules.buffer>=current_date
  UNION ALL
  SELECT b.date_from,b.date_to+1,CASE WHEN b.reason IN ('maintenance','renovation') THEN 'maintenance' WHEN b.reason='cleaning' THEN 'cleaning' ELSE 'external' END,
    CASE WHEN b.property_id=_property_id AND (public.is_property_owner(auth.uid(),_property_id) OR public.is_any_admin(auth.uid())) THEN b.id END
  FROM public.blocked_dates b WHERE b.property_id IN (SELECT id FROM fam) AND b.date_to>=current_date
$$;

CREATE OR REPLACE FUNCTION public.guard_blocked_dates_overlap() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.date_to < NEW.date_from THEN RAISE EXCEPTION 'Période invalide'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('booking:' || private.property_root(NEW.property_id)::text));
  IF EXISTS (SELECT 1 FROM public.public_reservations r
    WHERE r.property_id IN (SELECT f::text FROM private.property_family(NEW.property_id) f) AND public.reservation_is_active(r.status,r.hold_expires_at)
      AND r.check_in <= NEW.date_to AND r.check_out > NEW.date_from) THEN
    RAISE EXCEPTION 'Cette période contient une réservation SapSapHouse : elle ne peut pas être bloquée.';
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.create_reservation_hold(_property_id uuid, _check_in date, _check_out date, _guests integer, _name text, _phone text, _message text DEFAULT NULL::text)
RETURNS public.public_reservations
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _q jsonb; _prop record; _mins int; _row public.public_reservations; _email text; _min int;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Connexion requise pour réserver'; END IF;
  IF length(trim(coalesce(_name,''))) < 2 OR length(regexp_replace(coalesce(_phone,''),'\D','','g')) < 8 THEN
    RAISE EXCEPTION 'Nom et téléphone requis'; END IF;
  SELECT * INTO _prop FROM public.properties WHERE id=_property_id AND admin_status='published' AND listed AND status IS DISTINCT FROM 'rented';
  IF NOT FOUND THEN RAISE EXCEPTION 'Logement indisponible'; END IF;
  IF _prop.owner_id = _uid THEN RAISE EXCEPTION 'Vous ne pouvez pas réserver votre propre logement'; END IF;
  SELECT s.min_nights INTO _min FROM public.get_stay_rules(_property_id) s;
  IF (_check_out - _check_in) < coalesce(_min,1) THEN
    RAISE EXCEPTION 'Séjour minimum pour ce logement : % nuits', _min; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('booking:'||private.property_root(_property_id)::text));
  IF NOT public.check_availability(_property_id, _check_in, _check_out) THEN
    RAISE EXCEPTION 'Ces dates ne sont plus disponibles'; END IF;
  _q := public.quote_stay(_property_id, _check_in, _check_out);
  SELECT COALESCE((value)::text::int,10) INTO _mins FROM public.platform_settings WHERE key='booking_hold_minutes';
  SELECT email INTO _email FROM auth.users WHERE id=_uid;
  INSERT INTO public.public_reservations(property_id, property_title, property_quartier, user_name, user_email, user_phone, message,
    check_in, check_out, nights, guests_count, price_per_night, total_price, status, user_id, hold_expires_at, price_snapshot)
  VALUES (_property_id::text, _prop.title, _prop.quartier, trim(_name), _email, trim(_phone), NULLIF(trim(coalesce(_message,'')),''),
    _check_in, _check_out, _check_out-_check_in, GREATEST(1,coalesce(_guests,1)), (_q->>'base_per_night')::numeric::int,
    (_q->>'total')::numeric::int, 'awaiting_payment', _uid, now() + make_interval(mins => COALESCE(_mins,10)), _q)
  RETURNING * INTO _row;
  RETURN _row;
END $$;

CREATE OR REPLACE FUNCTION public.create_hourly_hold(_package_id uuid, _day date, _arrival time, _name text, _phone text, _message text DEFAULT NULL::text)
RETURNS public.public_reservations
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _q jsonb; _pk record; _prop record; _mins int; _row public.public_reservations; _email text;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Connexion requise pour réserver'; END IF;
  IF length(trim(coalesce(_name,''))) < 2 OR length(regexp_replace(coalesce(_phone,''),'\D','','g')) < 8 THEN
    RAISE EXCEPTION 'Nom et téléphone requis'; END IF;
  IF _day IS NULL OR _day < current_date OR _arrival IS NULL THEN RAISE EXCEPTION 'Choisissez un jour et une heure d''arrivée'; END IF;
  SELECT * INTO _pk FROM public.property_hourly_packages WHERE id=_package_id AND active;
  IF NOT FOUND THEN RAISE EXCEPTION 'Forfait indisponible'; END IF;
  SELECT * INTO _prop FROM public.properties WHERE id=_pk.property_id AND admin_status='published' AND listed AND status IS DISTINCT FROM 'rented';
  IF NOT FOUND OR NOT EXISTS (SELECT 1 FROM public.host_profiles WHERE user_id=_prop.owner_id AND hourly_enabled) THEN
    RAISE EXCEPTION 'Forfait indisponible'; END IF;
  IF _prop.owner_id = _uid THEN RAISE EXCEPTION 'Vous ne pouvez pas réserver votre propre logement'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('booking:'||private.property_root(_prop.id)::text));
  IF NOT public.check_availability(_prop.id, _day, _day + 1) THEN RAISE EXCEPTION 'Cette journée n''est plus disponible'; END IF;
  _q := jsonb_build_object('kind','hourly','hours',_pk.hours,'arrival_time',to_char(_arrival,'HH24:MI'),
    'base_per_night',_pk.price,'nights',1,'subtotal',_pk.price,'discount',0,'total',_pk.price,'monthly_discount_pct',0,'monthly_discount',0,
    'detail',jsonb_build_array(jsonb_build_object('date',_day,'price',_pk.price,'base',_pk.price,'rule',NULL,'label','Forfait '||_pk.hours||' h · arrivée '||to_char(_arrival,'HH24:MI'))),
    'quoted_at',now());
  SELECT COALESCE((value)::text::int,10) INTO _mins FROM public.platform_settings WHERE key='booking_hold_minutes';
  SELECT email INTO _email FROM auth.users WHERE id=_uid;
  INSERT INTO public.public_reservations(property_id, property_title, property_quartier, user_name, user_email, user_phone, message,
    check_in, check_out, nights, guests_count, price_per_night, total_price, status, user_id, hold_expires_at, price_snapshot)
  VALUES (_prop.id::text, _prop.title, _prop.quartier, trim(_name), _email, trim(_phone), NULLIF(trim(coalesce(_message,'')),''),
    _day, _day + 1, 1, 1, _pk.price, _pk.price, 'awaiting_payment', _uid, now() + make_interval(mins => COALESCE(_mins,10)), _q)
  RETURNING * INTO _row;
  RETURN _row;
END $$;
REVOKE EXECUTE ON FUNCTION public.create_hourly_hold(uuid, date, time, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_hourly_hold(uuid, date, time, text, text, text) TO authenticated;
