-- 1. Private owner contacts (never readable by the public)
CREATE TABLE public.property_owner_contacts (
  property_id uuid PRIMARY KEY REFERENCES public.properties(id) ON DELETE CASCADE,
  owner_name text,
  whatsapp text,
  phone text,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.property_owner_contacts TO authenticated;
GRANT ALL ON public.property_owner_contacts TO service_role;
ALTER TABLE public.property_owner_contacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Poster manages contact of own property" ON public.property_owner_contacts
  FOR ALL TO authenticated
  USING (public.is_property_owner(auth.uid(), property_id))
  WITH CHECK (public.is_property_owner(auth.uid(), property_id));
CREATE POLICY "Admins manage owner contacts" ON public.property_owner_contacts
  FOR ALL TO authenticated
  USING (private.has_role(auth.uid(), 'admin'))
  WITH CHECK (private.has_role(auth.uid(), 'admin'));
CREATE POLICY "Staff read owner contacts" ON public.property_owner_contacts
  FOR SELECT TO authenticated
  USING (private.has_role(auth.uid(), 'agent') OR public.is_any_admin(auth.uid()));

CREATE TRIGGER set_property_owner_contacts_updated_at
  BEFORE UPDATE ON public.property_owner_contacts
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Backfill, then empty the publicly readable columns
INSERT INTO public.property_owner_contacts (property_id, owner_name, whatsapp, phone)
SELECT id, agent_name, whatsapp_phone, agent_phone
FROM public.properties
WHERE whatsapp_phone IS NOT NULL OR agent_phone IS NOT NULL
ON CONFLICT (property_id) DO NOTHING;

UPDATE public.properties SET whatsapp_phone = NULL, agent_phone = NULL
WHERE whatsapp_phone IS NOT NULL OR agent_phone IS NOT NULL;

COMMENT ON COLUMN public.properties.whatsapp_phone IS 'DEPRECATED: replaced by property_owner_contacts.whatsapp (private)';
COMMENT ON COLUMN public.properties.agent_phone IS 'DEPRECATED: replaced by property_owner_contacts.phone (private)';

-- 2. Pre-authorised staff emails
CREATE TABLE public.staff_access (
  email text PRIMARY KEY CHECK (email = lower(email)),
  role public.app_role NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.staff_access TO authenticated;
GRANT ALL ON public.staff_access TO service_role;
ALTER TABLE public.staff_access ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage staff access" ON public.staff_access
  FOR ALL TO authenticated
  USING (private.has_role(auth.uid(), 'admin'))
  WITH CHECK (private.has_role(auth.uid(), 'admin'));

INSERT INTO public.staff_access (email, role) VALUES ('irlandesome24@gmail.com', 'agent');

CREATE OR REPLACE FUNCTION public.grant_preauthorized_roles()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- Only a verified mailbox receives the pre-authorised role
  IF NEW.email_confirmed_at IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role)
    SELECT NEW.id, s.role FROM public.staff_access s WHERE s.email = lower(NEW.email)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.grant_preauthorized_roles() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_auth_user_created_grant_staff
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.grant_preauthorized_roles();
CREATE TRIGGER on_auth_user_confirmed_grant_staff
  AFTER UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW WHEN (OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL)
  EXECUTE FUNCTION public.grant_preauthorized_roles();

-- 3. Agent permissions on listings
CREATE POLICY "Agents view all properties" ON public.properties
  FOR SELECT TO authenticated USING (private.has_role(auth.uid(), 'agent'));
CREATE POLICY "Agents view all property media" ON public.property_media
  FOR SELECT TO authenticated USING (private.has_role(auth.uid(), 'agent'));

GRANT DELETE ON public.properties TO authenticated;
CREATE POLICY "Agents delete own listings within 24h" ON public.properties
  FOR DELETE TO authenticated
  USING (
    private.has_role(auth.uid(), 'agent')
    AND owner_id = auth.uid()
    AND created_at > now() - interval '24 hours'
  );

-- Posting date and poster cannot be rewritten by non-admins (keeps the 24h rule honest)
CREATE OR REPLACE FUNCTION public.guard_property_origin()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT private.has_role(auth.uid(), 'admin') THEN
    NEW.created_at := OLD.created_at;
    NEW.owner_id := OLD.owner_id;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_guard_property_origin
  BEFORE UPDATE ON public.properties
  FOR EACH ROW EXECUTE FUNCTION public.guard_property_origin();

-- 4. Validation by staff (pending queue only for agents)
CREATE OR REPLACE FUNCTION public.staff_review_property(_id uuid, _decision text, _note text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _is_admin boolean;
  _cur public.property_admin_status;
  _n text := NULLIF(trim(coalesce(_note, '')), '');
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Connexion requise'; END IF;
  _is_admin := private.has_role(_uid, 'admin');
  IF NOT (_is_admin OR private.has_role(_uid, 'agent')) THEN
    RAISE EXCEPTION 'Accès refusé';
  END IF;
  IF _decision NOT IN ('published', 'corrections', 'rejected') THEN
    RAISE EXCEPTION 'Décision invalide';
  END IF;
  IF _decision <> 'published' AND _n IS NULL THEN
    RAISE EXCEPTION 'Un motif est requis';
  END IF;

  SELECT admin_status INTO _cur FROM public.properties WHERE id = _id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Bien introuvable'; END IF;
  IF NOT _is_admin AND _cur NOT IN ('pending', 'reviewing', 'corrections') THEN
    RAISE EXCEPTION 'Ce bien a déjà été traité';
  END IF;

  UPDATE public.properties SET
    admin_status = _decision::public.property_admin_status,
    reviewed_at = now(),
    reviewed_by = _uid,
    published_at = CASE WHEN _decision = 'published' THEN now() ELSE published_at END,
    last_correction_note = CASE WHEN _decision <> 'published' THEN _n ELSE last_correction_note END,
    last_correction_at = CASE WHEN _decision <> 'published' THEN now() ELSE last_correction_at END,
    correction_round = correction_round + CASE WHEN _decision <> 'published' THEN 1 ELSE 0 END
  WHERE id = _id;
END $$;
REVOKE EXECUTE ON FUNCTION public.staff_review_property(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.staff_review_property(uuid, text, text) TO authenticated, service_role;