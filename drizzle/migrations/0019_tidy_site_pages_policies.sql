DROP POLICY "Anyone reads published pages" ON public.site_pages;
DROP POLICY "Admins manage pages" ON public.site_pages;
CREATE POLICY "Visitors read published pages" ON public.site_pages FOR SELECT TO anon USING (status = 'published');
CREATE POLICY "Members read published pages, admins all" ON public.site_pages FOR SELECT TO authenticated
  USING (status = 'published' OR (select private.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins add pages" ON public.site_pages FOR INSERT TO authenticated
  WITH CHECK ((select private.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins edit pages" ON public.site_pages FOR UPDATE TO authenticated
  USING ((select private.has_role((select auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((select private.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins delete pages" ON public.site_pages FOR DELETE TO authenticated
  USING ((select private.has_role((select auth.uid()), 'admin'::public.app_role)));

DROP POLICY "Anyone reads site info" ON public.site_info;
DROP POLICY "Admins write site info" ON public.site_info;
CREATE POLICY "Anyone reads site info" ON public.site_info FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins add site info" ON public.site_info FOR INSERT TO authenticated
  WITH CHECK ((select private.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins edit site info" ON public.site_info FOR UPDATE TO authenticated
  USING ((select private.has_role((select auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((select private.has_role((select auth.uid()), 'admin'::public.app_role)));