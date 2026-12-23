ALTER TABLE public.locations ADD COLUMN city_short_name text NOT NULL DEFAULT '', ADD COLUMN quartier_short_name text NOT NULL DEFAULT '';
CREATE OR REPLACE FUNCTION public.sync_location_city_short_name() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP = 'INSERT' THEN
   SELECT coalesce((SELECT l.city_short_name FROM public.locations l WHERE l.country_code=NEW.country_code AND l.city=NEW.city ORDER BY l.id LIMIT 1), NEW.city_short_name) INTO NEW.city_short_name;
   RETURN NEW;
 END IF;
 IF NEW.city_short_name IS DISTINCT FROM OLD.city_short_name AND pg_trigger_depth() = 1 THEN
   UPDATE public.locations SET city_short_name=NEW.city_short_name WHERE country_code=NEW.country_code AND city=NEW.city AND id<>NEW.id AND city_short_name IS DISTINCT FROM NEW.city_short_name;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER inherit_city_short_name BEFORE INSERT ON public.locations FOR EACH ROW EXECUTE FUNCTION public.sync_location_city_short_name();
CREATE TRIGGER sync_city_short_name AFTER UPDATE OF city_short_name ON public.locations FOR EACH ROW EXECUTE FUNCTION public.sync_location_city_short_name();
REVOKE ALL ON FUNCTION public.sync_location_city_short_name() FROM PUBLIC;