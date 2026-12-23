CREATE OR REPLACE FUNCTION public.ring_listing_review_changes() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE recipient uuid;
BEGIN
 IF TG_OP='UPDATE' THEN
   FOR recipient IN SELECT DISTINCT uid FROM (SELECT owner_id AS uid FROM new_rows UNION SELECT owner_id FROM old_rows UNION SELECT user_id FROM public.user_roles WHERE role IN ('admin','agent') AND EXISTS (SELECT 1 FROM new_rows)) x WHERE uid IS NOT NULL LOOP
     PERFORM realtime.send('{}'::jsonb,'changed','listing-review:'||recipient::text,true);
   END LOOP;
 ELSE
   FOR recipient IN SELECT DISTINCT uid FROM (SELECT owner_id AS uid FROM changed_rows UNION SELECT user_id FROM public.user_roles WHERE role IN ('admin','agent') AND EXISTS (SELECT 1 FROM changed_rows)) x WHERE uid IS NOT NULL LOOP
     PERFORM realtime.send('{}'::jsonb,'changed','listing-review:'||recipient::text,true);
   END LOOP;
 END IF;
 RETURN NULL;
END $$;
CREATE TRIGGER ring_listing_review_insert AFTER INSERT ON public.properties REFERENCING NEW TABLE AS changed_rows FOR EACH STATEMENT EXECUTE FUNCTION public.ring_listing_review_changes();
CREATE TRIGGER ring_listing_review_delete AFTER DELETE ON public.properties REFERENCING OLD TABLE AS changed_rows FOR EACH STATEMENT EXECUTE FUNCTION public.ring_listing_review_changes();
CREATE TRIGGER ring_listing_review_update AFTER UPDATE ON public.properties REFERENCING NEW TABLE AS new_rows OLD TABLE AS old_rows FOR EACH STATEMENT EXECUTE FUNCTION public.ring_listing_review_changes();
CREATE POLICY "Private listing review signals" ON realtime.messages FOR SELECT TO authenticated USING (realtime.topic()='listing-review:'||(select auth.uid())::text);
CREATE OR REPLACE FUNCTION public.record_listing_review() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='INSERT' OR NEW.admin_status IS DISTINCT FROM OLD.admin_status OR NEW.owner_updated_at IS DISTINCT FROM OLD.owner_updated_at THEN
   INSERT INTO public.property_review_history(property_id,actor_id,action,previous_status,next_status,note)
   VALUES (NEW.id,auth.uid(),CASE WHEN TG_OP='INSERT' THEN 'creation' WHEN NEW.admin_status='published' THEN 'publication' WHEN NEW.admin_status='rejected' THEN 'refus' WHEN NEW.admin_status='paused' THEN 'masquage' ELSE 'soumission' END,CASE WHEN TG_OP='UPDATE' THEN OLD.admin_status::text END,NEW.admin_status::text,CASE WHEN NEW.admin_status='rejected' THEN NEW.last_correction_note END);
   IF NEW.admin_status='pending' AND (TG_OP='INSERT' OR OLD.admin_status IS DISTINCT FROM 'pending') THEN
     INSERT INTO public.notifications(user_id,type,title,body,data,link)
     SELECT DISTINCT user_id,'property_review_required','Bien à vérifier',coalesce(NEW.ref_code,'')||' · '||NEW.title,jsonb_build_object('property_id',NEW.id),CASE WHEN role='admin' THEN '/admin/moderation' ELSE '/proprietaire/validation' END FROM public.user_roles WHERE role IN ('admin','agent');
   END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.review_listing_version(_id uuid,_decision text,_note text,_expected_updated_at timestamptz) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE stamp timestamptz;
BEGIN
 IF auth.uid() IS NULL OR NOT (private.has_role(auth.uid(),'admin') OR private.has_role(auth.uid(),'agent')) THEN RAISE EXCEPTION 'Accès refusé'; END IF;
 SELECT updated_at INTO stamp FROM public.properties WHERE id=_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Bien introuvable'; END IF;
 IF stamp IS DISTINCT FROM _expected_updated_at THEN RAISE EXCEPTION 'Le bien a changé pendant la révision. Fermez puis rouvrez la fiche pour vérifier sa dernière version.'; END IF;
 PERFORM public.staff_review_property(_id,_decision,_note);
END $$;
REVOKE ALL ON FUNCTION public.review_listing_version(uuid,text,text,timestamptz) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.review_listing_version(uuid,text,text,timestamptz) TO authenticated,service_role;