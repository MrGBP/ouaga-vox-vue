-- Lot 6: occupant distinct from the payer
ALTER TABLE public.public_reservations
  ADD COLUMN occupant_name text,
  ADD COLUMN occupant_phone text,
  ADD COLUMN occupant_relation text,
  ADD COLUMN occupant_updated_at timestamptz;

CREATE OR REPLACE FUNCTION public.set_reservation_occupant(_id uuid, _name text, _phone text, _relation text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _uid uuid := auth.uid(); r public.public_reservations; _owner uuid;
  n text := nullif(trim(coalesce(_name,'')),''); p text := nullif(trim(coalesce(_phone,'')),'');
  rel text := left(nullif(trim(coalesce(_relation,'')),''),60);
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Connexion requise'; END IF;
  SELECT * INTO r FROM public.public_reservations WHERE id=_id FOR UPDATE;
  IF NOT FOUND OR r.user_id IS DISTINCT FROM _uid THEN RAISE EXCEPTION 'Réservation introuvable'; END IF;
  IF r.status IN ('refused','expired','cancelled') THEN RAISE EXCEPTION 'Cette réservation n''est plus active'; END IF;
  IF (now() AT TIME ZONE 'Africa/Ouagadougou')::date >= r.check_in THEN
    RAISE EXCEPTION 'La personne qui séjourne peut être modifiée jusqu''à la veille de l''arrivée seulement'; END IF;
  IF n IS NULL THEN
    p := NULL; rel := NULL;
  ELSIF length(n) < 2 OR length(n) > 100 OR p IS NULL OR length(p) > 30 OR length(regexp_replace(p,'\D','','g')) < 8 THEN
    RAISE EXCEPTION 'Nom et téléphone de la personne qui séjourne requis';
  END IF;
  UPDATE public.public_reservations
    SET occupant_name=n, occupant_phone=p, occupant_relation=rel, occupant_updated_at=now()
    WHERE id=_id;
  IF r.status IN ('paid_awaiting_owner','pending','confirmed')
     AND (r.occupant_name IS DISTINCT FROM n OR r.occupant_phone IS DISTINCT FROM p) THEN
    BEGIN SELECT owner_id INTO _owner FROM public.properties WHERE id = r.property_id::uuid;
    EXCEPTION WHEN OTHERS THEN _owner := NULL; END;
    PERFORM public.emit_notification(_owner, 'reservations', 'occupant_changed', 'Personne qui séjourne modifiée',
      coalesce(r.property_title,'Logement') || ' · ' || to_char(r.check_in,'DD/MM/YYYY') || ' : ' ||
      coalesce(n || ' (' || p || ')', r.user_name) || ' séjournera. Réservé par ' || r.user_name || '.',
      'normal', 'reservation', r.id::text, '/proprietaire/reservations');
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.set_reservation_occupant(uuid,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_reservation_occupant(uuid,text,text,text) TO authenticated;

-- Lot 8: editable site pages with version history
CREATE TABLE public.site_pages (
  slug text PRIMARY KEY CHECK (slug ~ '^[a-z0-9-]{2,60}$'),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  content text NOT NULL DEFAULT '' CHECK (length(content) <= 60000),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  footer_group text NOT NULL CHECK (footer_group IN ('sapsaphouse','voyageurs','proprietaires','legal')),
  sort_order integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
CREATE TABLE public.site_page_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL REFERENCES public.site_pages(slug) ON DELETE CASCADE,
  title text NOT NULL, content text NOT NULL, status text NOT NULL,
  saved_at timestamptz NOT NULL, saved_by uuid
);
CREATE INDEX site_page_versions_slug_idx ON public.site_page_versions (slug, saved_at DESC);
GRANT SELECT ON public.site_pages TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_pages TO authenticated;
GRANT SELECT ON public.site_page_versions TO authenticated;
GRANT ALL ON public.site_pages, public.site_page_versions TO service_role;
ALTER TABLE public.site_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_page_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads published pages" ON public.site_pages FOR SELECT TO anon, authenticated USING (status = 'published');
CREATE POLICY "Admins manage pages" ON public.site_pages FOR ALL TO authenticated
  USING (private.has_role((select auth.uid()), 'admin'::public.app_role))
  WITH CHECK (private.has_role((select auth.uid()), 'admin'::public.app_role));
CREATE POLICY "Admins read page versions" ON public.site_page_versions FOR SELECT TO authenticated
  USING (private.has_role((select auth.uid()), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.keep_site_page_version() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.title IS DISTINCT FROM OLD.title OR NEW.content IS DISTINCT FROM OLD.content OR NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.site_page_versions(slug,title,content,status,saved_at,saved_by)
    VALUES (OLD.slug, OLD.title, OLD.content, OLD.status, OLD.updated_at, OLD.updated_by);
    NEW.updated_at := now(); NEW.updated_by := auth.uid();
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_keep_site_page_version BEFORE UPDATE ON public.site_pages
  FOR EACH ROW EXECUTE FUNCTION public.keep_site_page_version();

INSERT INTO public.site_pages (slug, title, footer_group, sort_order) VALUES
  ('a-propos', 'À propos', 'sapsaphouse', 1),
  ('comment-ca-marche', 'Comment ça marche', 'sapsaphouse', 2),
  ('confiance-securite', 'Confiance et sécurité', 'sapsaphouse', 3),
  ('reserver-pour-un-proche', 'Réserver pour un proche', 'voyageurs', 2),
  ('questions-frequentes', 'Questions fréquentes', 'voyageurs', 4),
  ('standard-sapsaphouse', 'Le standard SapSapHouse', 'proprietaires', 2),
  ('questions-frequentes-hotes', 'Questions fréquentes des hôtes', 'proprietaires', 3),
  ('conditions-reservation', 'Conditions de réservation', 'legal', 1),
  ('conditions-hotes', 'Conditions pour les hôtes', 'legal', 2),
  ('politique-confidentialite', 'Politique de confidentialité', 'legal', 3),
  ('politique-cookies', 'Politique de cookies', 'legal', 4);

-- Company details shown in the footer and legal notice
CREATE TABLE public.site_info (
  id text PRIMARY KEY DEFAULT 'main' CHECK (id = 'main'),
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.site_info TO anon;
GRANT SELECT, INSERT, UPDATE ON public.site_info TO authenticated;
GRANT ALL ON public.site_info TO service_role;
ALTER TABLE public.site_info ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads site info" ON public.site_info FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins write site info" ON public.site_info FOR ALL TO authenticated
  USING (private.has_role((select auth.uid()), 'admin'::public.app_role))
  WITH CHECK (private.has_role((select auth.uid()), 'admin'::public.app_role));
INSERT INTO public.site_info (id, data) VALUES ('main', jsonb_build_object(
  'company_name', 'SapSapHouse SARL',
  'legal_form', 'Société à responsabilité limitée (SARL)',
  'rccm', '', 'ifu', '',
  'head_office', 'Kamboinsin, arrondissement 9, Ouagadougou, Burkina Faso',
  'publisher', 'Nikiéma André Marie',
  'host', '',
  'phone', '+226 50 44 25 95',
  'whatsapp', '+22650442595',
  'email', '',
  'facebook', 'https://www.facebook.com/Sapsaphouse',
  'instagram', 'https://www.instagram.com/sapsaphouse',
  'tiktok', 'https://www.tiktok.com/@sapsaphouse'));

-- Contact requests
CREATE SEQUENCE public.contact_request_number_seq START 1001;
CREATE TABLE public.contact_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number text NOT NULL UNIQUE,
  name text NOT NULL, phone text NOT NULL, email text,
  subject text NOT NULL, property_ref text, message text NOT NULL,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','in_progress','done')),
  user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  handled_by uuid
);
CREATE INDEX contact_requests_status_idx ON public.contact_requests (status, created_at DESC);
CREATE INDEX contact_requests_phone_idx ON public.contact_requests (phone, created_at DESC);
GRANT SELECT, UPDATE ON public.contact_requests TO authenticated;
GRANT ALL ON public.contact_requests TO service_role;
ALTER TABLE public.contact_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read contact requests" ON public.contact_requests FOR SELECT TO authenticated
  USING (private.has_role((select auth.uid()), 'admin'::public.app_role));
CREATE POLICY "Admins update contact requests" ON public.contact_requests FOR UPDATE TO authenticated
  USING (private.has_role((select auth.uid()), 'admin'::public.app_role))
  WITH CHECK (private.has_role((select auth.uid()), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.submit_contact_request(_name text, _phone text, _email text, _subject text, _property_ref text, _message text, _website text DEFAULT NULL)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE n text := trim(coalesce(_name,'')); p text := trim(coalesce(_phone,''));
  e text := nullif(trim(coalesce(_email,'')),''); s text := trim(coalesce(_subject,''));
  ref text := nullif(upper(trim(coalesce(_property_ref,''))),''); m text := trim(coalesce(_message,''));
  digits text; ticket text;
BEGIN
  -- Hidden field filled only by automated senders: accept silently, store nothing.
  IF nullif(trim(coalesce(_website,'')),'') IS NOT NULL THEN RETURN 'D-0000'; END IF;
  digits := regexp_replace(p,'\D','','g');
  IF length(n) < 2 OR length(n) > 100 THEN RAISE EXCEPTION 'Nom requis'; END IF;
  IF length(digits) < 8 OR length(p) > 30 THEN RAISE EXCEPTION 'Téléphone invalide'; END IF;
  IF e IS NOT NULL AND (length(e) > 255 OR e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') THEN RAISE EXCEPTION 'E-mail invalide'; END IF;
  IF s NOT IN ('Réservation','Paiement','Remboursement ou annulation','Publier un bien','Problème technique','Autre') THEN RAISE EXCEPTION 'Sujet invalide'; END IF;
  IF ref IS NOT NULL AND length(ref) > 20 THEN RAISE EXCEPTION 'Référence invalide'; END IF;
  IF length(m) < 10 OR length(m) > 2000 THEN RAISE EXCEPTION 'Message : entre 10 et 2000 caractères'; END IF;
  IF (SELECT count(*) FROM public.contact_requests WHERE regexp_replace(phone,'\D','','g') = digits AND created_at > now() - interval '1 hour') >= 3
     OR (SELECT count(*) FROM public.contact_requests WHERE created_at > now() - interval '1 hour') >= 60 THEN
    RAISE EXCEPTION 'Trop de demandes envoyées. Réessayez plus tard ou écrivez-nous sur WhatsApp.'; END IF;
  ticket := 'D-' || lpad(nextval('public.contact_request_number_seq')::text, 5, '0');
  INSERT INTO public.contact_requests(ticket_number,name,phone,email,subject,property_ref,message,user_id)
  VALUES (ticket,n,p,e,s,ref,m,auth.uid());
  PERFORM public.notify_admins('clients', 'contact_request', 'Nouvelle demande de contact ' || ticket,
    s || ' · ' || n || ' · ' || p, 'normal', 'contact_request', ticket, '/admin/demandes?q=' || ticket);
  RETURN ticket;
END $$;
REVOKE ALL ON FUNCTION public.submit_contact_request(text,text,text,text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_contact_request(text,text,text,text,text,text,text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.touch_contact_request() RETURNS trigger
LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN NEW.updated_at := now(); NEW.handled_by := auth.uid(); RETURN NEW; END $$;
CREATE TRIGGER trg_touch_contact_request BEFORE UPDATE ON public.contact_requests
  FOR EACH ROW EXECUTE FUNCTION public.touch_contact_request();