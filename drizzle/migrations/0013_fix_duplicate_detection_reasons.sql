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
    _reasons := array_remove(ARRAY[
      CASE WHEN c.same_location THEN 'location' END,
      CASE WHEN c.same_address AND c.same_quartier THEN 'address' END,
      CASE WHEN c.same_title AND c.same_quartier THEN 'title' END,
      CASE WHEN c.same_contact AND c.same_quartier AND c.same_specs THEN 'contact' END
    ]::text[], NULL);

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

DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT id FROM public.properties ORDER BY created_at LOOP
    PERFORM private.detect_property_duplicates(r.id);
  END LOOP;
END $$;