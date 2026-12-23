
CREATE OR REPLACE FUNCTION public.alert_house_rules_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF nullif(trim(coalesce(NEW.house_rules,'')),'') IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.house_rules IS DISTINCT FROM OLD.house_rules) THEN
    PERFORM public.notify_admins('owners','house_rules_changed','Règlement de la maison modifié',
      left(NEW.house_rules, 180), 'normal',
      CASE WHEN TG_TABLE_NAME='host_profiles' THEN 'host' ELSE 'property' END,
      CASE WHEN TG_TABLE_NAME='host_profiles' THEN (to_jsonb(NEW)->>'user_id') ELSE (to_jsonb(NEW)->>'property_id') END,
      CASE WHEN TG_TABLE_NAME='host_profiles' THEN '/admin/users-live' ELSE '/admin/biens-live' END, '{}'::jsonb);
  END IF;
  RETURN NEW;
END $$;

DROP POLICY "Hosts read own host profile" ON public.host_profiles;
DROP POLICY "Hosts create own host profile" ON public.host_profiles;
DROP POLICY "Hosts update own host profile" ON public.host_profiles;
DROP POLICY "Admins manage host profiles" ON public.host_profiles;
CREATE POLICY "Hosts and admins read host profiles" ON public.host_profiles FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.is_any_admin((select auth.uid()))));
CREATE POLICY "Hosts and admins create host profiles" ON public.host_profiles FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()) OR (select private.has_role((select auth.uid()),'admin')));
CREATE POLICY "Hosts and admins update host profiles" ON public.host_profiles FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()) OR (select private.has_role((select auth.uid()),'admin')))
  WITH CHECK (user_id = (select auth.uid()) OR (select private.has_role((select auth.uid()),'admin')));
CREATE POLICY "Admins delete host profiles" ON public.host_profiles FOR DELETE TO authenticated
  USING ((select private.has_role((select auth.uid()),'admin')));

DROP POLICY "Owners and staff read hourly packages" ON public.property_hourly_packages;
DROP POLICY "Enabled owners add hourly packages" ON public.property_hourly_packages;
DROP POLICY "Enabled owners edit hourly packages" ON public.property_hourly_packages;
DROP POLICY "Owners remove hourly packages" ON public.property_hourly_packages;
DROP POLICY "Admins manage hourly packages" ON public.property_hourly_packages;
CREATE POLICY "Owners and staff read hourly packages" ON public.property_hourly_packages FOR SELECT TO authenticated
  USING (public.is_property_owner((select auth.uid()), property_id) OR (select public.is_any_admin((select auth.uid()))) OR (select private.has_role((select auth.uid()),'agent')));
CREATE POLICY "Enabled owners and admins add hourly packages" ON public.property_hourly_packages FOR INSERT TO authenticated
  WITH CHECK ((select private.has_role((select auth.uid()),'admin'))
    OR (public.is_property_owner((select auth.uid()), property_id) AND (select EXISTS (SELECT 1 FROM public.host_profiles hp WHERE hp.user_id = (select auth.uid()) AND hp.hourly_enabled))));
CREATE POLICY "Enabled owners and admins edit hourly packages" ON public.property_hourly_packages FOR UPDATE TO authenticated
  USING ((select private.has_role((select auth.uid()),'admin'))
    OR (public.is_property_owner((select auth.uid()), property_id) AND (select EXISTS (SELECT 1 FROM public.host_profiles hp WHERE hp.user_id = (select auth.uid()) AND hp.hourly_enabled))))
  WITH CHECK ((select private.has_role((select auth.uid()),'admin')) OR public.is_property_owner((select auth.uid()), property_id));
CREATE POLICY "Owners and admins remove hourly packages" ON public.property_hourly_packages FOR DELETE TO authenticated
  USING ((select private.has_role((select auth.uid()),'admin')) OR public.is_property_owner((select auth.uid()), property_id));
