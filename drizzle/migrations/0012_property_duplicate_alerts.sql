CREATE TABLE public.property_duplicate_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  duplicate_of uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  reasons text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','distinct','duplicate','closed')),
  removed_property_id uuid,
  decision_note text,
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (property_id <> duplicate_of)
);
CREATE UNIQUE INDEX property_duplicate_alerts_pair_idx
  ON public.property_duplicate_alerts (LEAST(property_id, duplicate_of), GREATEST(property_id, duplicate_of));
CREATE INDEX property_duplicate_alerts_property_idx ON public.property_duplicate_alerts (property_id, status);
CREATE INDEX property_duplicate_alerts_duplicate_of_idx ON public.property_duplicate_alerts (duplicate_of);

GRANT SELECT ON public.property_duplicate_alerts TO authenticated;
GRANT ALL ON public.property_duplicate_alerts TO service_role;
ALTER TABLE public.property_duplicate_alerts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read duplicate alerts" ON public.property_duplicate_alerts
  FOR SELECT TO authenticated
  USING (private.has_role(auth.uid(), 'agent') OR public.is_any_admin(auth.uid()));

CREATE TRIGGER set_property_duplicate_alerts_updated_at
  BEFORE UPDATE ON public.property_duplicate_alerts
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Text and phone keys used to compare listings
CREATE OR REPLACE FUNCTION private.norm_key(_t text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT regexp_replace(
    translate(lower(coalesce(_t, '')), 'àâäáãåçéèêëíìîïñóòôöõúùûüýÿ', 'aaaaaaceeeeiiiinooooouuuuyy'),
    '[^a-z0-9]', '', 'g')
$$;
CREATE OR REPLACE FUNCTION private.phone_key(_t text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE WHEN length(regexp_replace(coalesce(_t, ''), '\D', '', 'g')) >= 8
    THEN right(regexp_replace(_t, '\D', '', 'g'), 8) END
$$;

-- Compares one listing with the others and opens an alert per look-alike held by another owner
CREATE OR REPLACE FUNCTION private.detect_property_duplicates(_id uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  p record; c record; _u record;
  _reasons text[]; _newer uuid; _older uuid; _newer_title text; _older_title text;
  _alert uuid; _n integer := 0;
BEGIN
  SELECT pr.id, pr.title, pr.type, pr.price, pr.quartier, pr.address, pr.latitude, pr.longitude,
         pr.bedrooms, pr.owner_id, pr.admin_status, pr.country_code, pr.created_at,
         private.phone_key(oc.whatsapp) AS wk, private.phone_key(oc.phone) AS pk
    INTO p
    FROM public.properties pr
    LEFT JOIN public.property_owner_contacts oc ON oc.property_id = pr.id
   WHERE pr.id = _id;
  IF NOT FOUND OR p.admin_status IN ('rejected', 'inactive') THEN RETURN 0; END IF;

  FOR c IN
    SELECT o.id, o.title, o.created_at,
      (o.owner_id IS DISTINCT FROM p.owner_id) AS other_poster,
      (COALESCE(p.wk, p.pk) IS NOT NULL AND COALESCE(private.phone_key(oc.whatsapp), private.phone_key(oc.phone)) IS NOT NULL) AS both_contacts,
      (   (p.wk IS NOT NULL AND p.wk IN (private.phone_key(oc.whatsapp), private.phone_key(oc.phone)))
       OR (p.pk IS NOT NULL AND p.pk IN (private.phone_key(oc.whatsapp), private.phone_key(oc.phone)))) IS TRUE AS same_contact,
      private.norm_key(o.quartier) = private.norm_key(p.quartier) AS same_quartier,
      (  NOT (abs(p.latitude - 12.3714) < 0.00005 AND abs(p.longitude + 1.5197) < 0.00005)
         AND sqrt(power((o.latitude - p.latitude) * 111320, 2)
                + power((o.longitude - p.longitude) * 111320 * cos(radians(p.latitude::float8)), 2)) < 40
         AND (o.type = p.type OR o.bedrooms IS NOT DISTINCT FROM p.bedrooms)) AS same_location,
      (  length(private.norm_key(p.address)) >= 10
         AND private.norm_key(p.address) <> private.norm_key(p.quartier)
         AND private.norm_key(o.address) = private.norm_key(p.address)) AS same_address,
      (  length(private.norm_key(p.title)) >= 8
         AND private.norm_key(o.title) = private.norm_key(p.title)) AS same_title,
      (  o.type = p.type AND o.price = p.price AND o.bedrooms IS NOT DISTINCT FROM p.bedrooms) AS same_specs
    FROM public.properties o
    LEFT JOIN public.property_owner_contacts oc ON oc.property_id = o.id
    WHERE o.id <> p.id
      AND o.admin_status NOT IN ('rejected', 'inactive')
      AND o.country_code = p.country_code
  LOOP
    _reasons := '{}';
    IF c.same_location THEN _reasons := _reasons || 'location'; END IF;
    IF c.same_address AND c.same_quartier THEN _reasons := _reasons || 'address'; END IF;
    IF c.same_title AND c.same_quartier THEN _reasons := _reasons || 'title'; END IF;
    IF c.same_contact AND c.same_quartier AND c.same_specs THEN _reasons := _reasons || 'contact'; END IF;

    -- Only a look-alike held by another account or another owner contact is a conflict
    CONTINUE WHEN cardinality(_reasons) = 0;
    CONTINUE WHEN NOT (c.other_poster OR (c.both_contacts AND NOT c.same_contact));

    IF (p.created_at, p.id) > (c.created_at, c.id) THEN
      _newer := p.id; _newer_title := p.title; _older := c.id; _older_title := c.title;
    ELSE
      _newer := c.id; _newer_title := c.title; _older := p.id; _older_title := p.title;
    END IF;

    _alert := NULL;
    INSERT INTO public.property_duplicate_alerts AS a (property_id, duplicate_of, reasons)
    VALUES (_newer, _older, _reasons)
    ON CONFLICT (LEAST(property_id, duplicate_of), GREATEST(property_id, duplicate_of))
    DO UPDATE SET status = 'open', reasons = EXCLUDED.reasons, removed_property_id = NULL,
                  decision_note = NULL, decided_by = NULL, decided_at = NULL
      WHERE a.status IN ('closed', 'duplicate')
    RETURNING a.id INTO _alert;

    IF _alert IS NOT NULL THEN
      _n := _n + 1;
      FOR _u IN
        SELECT user_id, bool_or(role IN ('admin', 'admin_readonly')) AS is_admin
          FROM public.user_roles
         WHERE role IN ('admin', 'admin_readonly', 'agent')
         GROUP BY user_id
      LOOP
        PERFORM public.emit_notification(
          _u.user_id, 'properties', 'property_duplicate', 'Doublon possible',
          'Le bien « ' || COALESCE(_newer_title, '') || ' » ressemble à « ' || COALESCE(_older_title, '')
            || ' », déjà enregistré par un autre propriétaire. À vérifier avant publication.',
          'high', 'property', _newer::text,
          CASE WHEN _u.is_admin THEN '/admin/moderation' ELSE '/proprietaire/validation' END,
          jsonb_build_object('alert_id', _alert, 'property_id', _newer, 'duplicate_of', _older, 'reasons', _reasons));
      END LOOP;
    END IF;
  END LOOP;
  RETURN _n;
END $$;
REVOKE EXECUTE ON FUNCTION private.detect_property_duplicates(uuid) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.trg_detect_property_duplicates() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.admin_status IN ('rejected', 'inactive') THEN
    UPDATE public.property_duplicate_alerts
       SET status = 'closed', decided_at = now()
     WHERE status = 'open' AND (property_id = NEW.id OR duplicate_of = NEW.id);
  ELSE
    PERFORM private.detect_property_duplicates(NEW.id);
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.trg_detect_property_duplicates() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_detect_property_duplicates
  AFTER INSERT OR UPDATE OF title, address, quartier, latitude, longitude, type, bedrooms, price, admin_status, owner_id
  ON public.properties
  FOR EACH ROW EXECUTE FUNCTION public.trg_detect_property_duplicates();

CREATE OR REPLACE FUNCTION public.trg_detect_duplicates_from_contact() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM private.detect_property_duplicates(NEW.property_id);
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.trg_detect_duplicates_from_contact() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_detect_duplicates_from_contact
  AFTER INSERT OR UPDATE OF whatsapp, phone ON public.property_owner_contacts
  FOR EACH ROW EXECUTE FUNCTION public.trg_detect_duplicates_from_contact();

-- A listing with an open duplicate alert cannot go online until staff decides
CREATE OR REPLACE FUNCTION public.guard_publish_with_open_duplicate() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.admin_status = 'published' AND OLD.admin_status IS DISTINCT FROM 'published'
     AND EXISTS (SELECT 1 FROM public.property_duplicate_alerts a WHERE a.property_id = NEW.id AND a.status = 'open') THEN
    RAISE EXCEPTION 'Doublon possible : traitez d''abord l''alerte doublon de ce bien avant de le publier.';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.guard_publish_with_open_duplicate() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_guard_publish_with_open_duplicate
  BEFORE UPDATE OF admin_status ON public.properties
  FOR EACH ROW EXECUTE FUNCTION public.guard_publish_with_open_duplicate();

-- Staff decision: 'distinct' keeps both listings, 'duplicate' refuses the chosen one
CREATE OR REPLACE FUNCTION public.staff_resolve_duplicate(_alert uuid, _decision text, _remove uuid DEFAULT NULL, _note text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _is_admin boolean;
  a public.property_duplicate_alerts;
  _cur public.property_admin_status;
  _n text := NULLIF(trim(coalesce(_note, '')), '');
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Connexion requise'; END IF;
  _is_admin := private.has_role(_uid, 'admin');
  IF NOT (_is_admin OR private.has_role(_uid, 'agent')) THEN RAISE EXCEPTION 'Accès refusé'; END IF;
  IF _decision NOT IN ('distinct', 'duplicate') THEN RAISE EXCEPTION 'Décision invalide'; END IF;

  SELECT * INTO a FROM public.property_duplicate_alerts WHERE id = _alert FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Alerte introuvable'; END IF;
  IF a.status <> 'open' THEN RAISE EXCEPTION 'Cette alerte a déjà été traitée'; END IF;

  IF _decision = 'duplicate' THEN
    IF _remove IS NULL OR _remove NOT IN (a.property_id, a.duplicate_of) THEN
      RAISE EXCEPTION 'Choisissez l''annonce à annuler';
    END IF;
    SELECT admin_status INTO _cur FROM public.properties WHERE id = _remove FOR UPDATE;
    IF NOT _is_admin AND _cur NOT IN ('pending', 'reviewing', 'corrections') THEN
      RAISE EXCEPTION 'Seul l''administrateur peut annuler une annonce déjà publiée';
    END IF;
  END IF;

  UPDATE public.property_duplicate_alerts SET
    status = _decision, decision_note = _n, decided_by = _uid, decided_at = now(),
    removed_property_id = CASE WHEN _decision = 'duplicate' THEN _remove END
  WHERE id = _alert;

  IF _decision = 'duplicate' THEN
    UPDATE public.properties SET
      admin_status = 'rejected', reviewed_at = now(), reviewed_by = _uid,
      last_correction_note = COALESCE(_n, 'Doublon : ce bien est déjà enregistré sur SapSapHouse.'),
      last_correction_at = now(), correction_round = correction_round + 1
    WHERE id = _remove;
  END IF;

  INSERT INTO public.audit_log (actor_id, entity, entity_id, action, details)
  VALUES (_uid, 'property_duplicate_alert', _alert::text, _decision,
          jsonb_build_object('property_id', a.property_id, 'duplicate_of', a.duplicate_of, 'removed', _remove, 'note', _n));
END $$;
REVOKE EXECUTE ON FUNCTION public.staff_resolve_duplicate(uuid, text, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.staff_resolve_duplicate(uuid, text, uuid, text) TO authenticated, service_role;

-- First pass over the listings already recorded
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT id FROM public.properties ORDER BY created_at LOOP
    PERFORM private.detect_property_duplicates(r.id);
  END LOOP;
END $$;