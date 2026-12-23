UPDATE public.properties SET admin_status = CASE WHEN admin_status = 'reviewing' THEN 'pending'::public.property_admin_status WHEN admin_status = 'corrections' THEN 'rejected'::public.property_admin_status ELSE 'paused'::public.property_admin_status END, last_correction_note = CASE WHEN admin_status = 'corrections' THEN coalesce(nullif(trim(last_correction_note),''),'Annonce à corriger avant une nouvelle soumission.') ELSE last_correction_note END WHERE admin_status IN ('reviewing','corrections','inactive');
UPDATE public.properties SET status='rented', admin_status='paused' WHERE admin_status='rented';
CREATE TABLE public.property_review_history (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
 actor_id uuid, action text NOT NULL, previous_status text, next_status text NOT NULL, note text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX property_review_history_property_date_idx ON public.property_review_history(property_id,created_at DESC);
GRANT SELECT ON public.property_review_history TO authenticated;
GRANT ALL ON public.property_review_history TO service_role;
ALTER TABLE public.property_review_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Review history for owner and staff" ON public.property_review_history FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()),'admin')) OR (select public.has_role((select auth.uid()),'agent')) OR EXISTS (SELECT 1 FROM public.properties p WHERE p.id=property_id AND p.owner_id=(select auth.uid())));
CREATE OR REPLACE FUNCTION public.guard_listing_review() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE changed boolean; authorized boolean := coalesce(current_setting('app.listing_decision',true),'')='on';
BEGIN
 IF TG_OP='INSERT' THEN
   NEW.admin_status := CASE WHEN NEW.admin_status='inactive' THEN 'inactive'::public.property_admin_status ELSE 'pending'::public.property_admin_status END;
   NEW.published_at:=NULL; NEW.reviewed_at:=NULL; NEW.reviewed_by:=NULL;
   RETURN NEW;
 END IF;
 changed := (to_jsonb(NEW) - ARRAY['admin_status','status','available','updated_at','created_at','view_count','favorite_count','reviewed_at','reviewed_by','published_at','owner_updated_at','last_correction_note','last_correction_at','correction_round','ref_code']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['admin_status','status','available','updated_at','created_at','view_count','favorite_count','reviewed_at','reviewed_by','published_at','owner_updated_at','last_correction_note','last_correction_at','correction_round','ref_code']);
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
CREATE TRIGGER trg_z_guard_listing_review BEFORE INSERT OR UPDATE ON public.properties FOR EACH ROW EXECUTE FUNCTION public.guard_listing_review();
CREATE OR REPLACE FUNCTION public.staff_review_property(_id uuid,_decision text,_note text DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); is_admin boolean; cur public.properties; n text:=nullif(trim(coalesce(_note,'')),''); decision text; previous_flag text:=coalesce(current_setting('app.listing_decision',true),'');
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Connexion requise'; END IF;
 is_admin:=private.has_role(uid,'admin');
 IF NOT (is_admin OR private.has_role(uid,'agent')) THEN RAISE EXCEPTION 'Accès refusé'; END IF;
 decision:=CASE WHEN _decision='corrections' THEN 'rejected' WHEN _decision='reviewing' THEN 'pending' WHEN _decision='rented' THEN 'paused' ELSE _decision END;
 IF decision NOT IN ('published','rejected','pending','paused','inactive') THEN RAISE EXCEPTION 'Décision invalide'; END IF;
 IF decision='rejected' AND n IS NULL THEN RAISE EXCEPTION 'Un motif est requis'; END IF;
 SELECT * INTO cur FROM public.properties WHERE id=_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Bien introuvable'; END IF;
 IF NOT is_admin AND (cur.admin_status<>'pending' OR decision NOT IN ('published','rejected')) THEN RAISE EXCEPTION 'Ce bien n’est pas en attente de validation'; END IF;
 IF decision='published' THEN
   IF cur.admin_status NOT IN ('pending','paused') THEN RAISE EXCEPTION 'Soumettez le bien à révision avant publication'; END IF;
   IF cur.status='rented' THEN RAISE EXCEPTION 'Un bien loué ne peut pas être publié'; END IF;
   IF nullif(trim(cur.title),'') IS NULL OR nullif(trim(cur.quartier),'') IS NULL OR cur.price<=0 THEN RAISE EXCEPTION 'Vérifiez le titre, le quartier et le prix avant publication'; END IF;
 END IF;
 PERFORM set_config('app.listing_decision','on',true);
 UPDATE public.properties SET admin_status=decision::public.property_admin_status, reviewed_at=now(), reviewed_by=uid,
 published_at=CASE WHEN decision='published' THEN now() ELSE published_at END,
 last_correction_note=CASE WHEN decision='rejected' THEN n ELSE last_correction_note END,
 last_correction_at=CASE WHEN decision='rejected' THEN now() ELSE last_correction_at END,
 correction_round=correction_round+CASE WHEN decision='rejected' THEN 1 ELSE 0 END WHERE id=_id;
 PERFORM set_config('app.listing_decision',previous_flag,true);
END $$;
REVOKE ALL ON FUNCTION public.staff_review_property(uuid,text,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.staff_review_property(uuid,text,text) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.revise_listing_related_content() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE pid uuid;
BEGIN
 IF TG_OP='UPDATE' AND to_jsonb(NEW) IS NOT DISTINCT FROM to_jsonb(OLD) THEN RETURN NEW; END IF;
 IF TG_OP<>'INSERT' THEN
   pid:=OLD.property_id;
   UPDATE public.properties SET admin_status=CASE WHEN admin_status='inactive' THEN 'inactive'::public.property_admin_status ELSE 'pending'::public.property_admin_status END, owner_updated_at=now(), reviewed_at=NULL, reviewed_by=NULL WHERE id=pid;
 END IF;
 IF TG_OP<>'DELETE' AND (TG_OP='INSERT' OR NEW.property_id IS DISTINCT FROM OLD.property_id) THEN
   pid:=NEW.property_id;
   UPDATE public.properties SET admin_status=CASE WHEN admin_status='inactive' THEN 'inactive'::public.property_admin_status ELSE 'pending'::public.property_admin_status END, owner_updated_at=now(), reviewed_at=NULL, reviewed_by=NULL WHERE id=pid;
 END IF;
 RETURN coalesce(NEW,OLD);
END $$;
CREATE TRIGGER trg_review_media AFTER INSERT OR UPDATE OR DELETE ON public.property_media FOR EACH ROW EXECUTE FUNCTION public.revise_listing_related_content();
CREATE TRIGGER trg_review_pois AFTER INSERT OR UPDATE OR DELETE ON public.pois FOR EACH ROW EXECUTE FUNCTION public.revise_listing_related_content();
CREATE TRIGGER trg_review_owner_contacts AFTER INSERT OR UPDATE OR DELETE ON public.property_owner_contacts FOR EACH ROW EXECUTE FUNCTION public.revise_listing_related_content();
CREATE OR REPLACE FUNCTION public.record_listing_review() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='INSERT' OR NEW.admin_status IS DISTINCT FROM OLD.admin_status OR NEW.owner_updated_at IS DISTINCT FROM OLD.owner_updated_at THEN
   INSERT INTO public.property_review_history(property_id,actor_id,action,previous_status,next_status,note)
   VALUES (NEW.id,auth.uid(),CASE WHEN TG_OP='INSERT' THEN 'creation' WHEN NEW.admin_status='published' THEN 'publication' WHEN NEW.admin_status='rejected' THEN 'refus' WHEN NEW.admin_status='paused' THEN 'masquage' ELSE 'soumission' END,CASE WHEN TG_OP='UPDATE' THEN OLD.admin_status::text END,NEW.admin_status::text,CASE WHEN NEW.admin_status='rejected' THEN NEW.last_correction_note END);
   IF NEW.admin_status='pending' THEN
     INSERT INTO public.notifications(user_id,type,title,body,data,link)
     SELECT DISTINCT user_id,'property_review_required','Bien à vérifier',coalesce(NEW.ref_code,'')||' · '||NEW.title,jsonb_build_object('property_id',NEW.id),CASE WHEN role='admin' THEN '/admin/moderation' ELSE '/proprietaire/validation' END
     FROM public.user_roles WHERE role IN ('admin','agent');
   END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER trg_record_listing_review AFTER INSERT OR UPDATE ON public.properties FOR EACH ROW EXECUTE FUNCTION public.record_listing_review();