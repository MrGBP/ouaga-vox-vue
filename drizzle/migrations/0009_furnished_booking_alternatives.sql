CREATE OR REPLACE FUNCTION public.suggest_alternatives(_property_id uuid, _check_in date, _check_out date, _limit integer DEFAULT 3)
RETURNS TABLE(id uuid,title text,quartier text,city text,price numeric,image text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH ref AS (SELECT city,quartier,country_code,price FROM public.properties WHERE id=_property_id)
  SELECT p.id,p.title,p.quartier,p.city,p.price,(p.images)[1]
  FROM public.properties p,ref
  WHERE p.id<>_property_id AND p.admin_status='published' AND p.status IS DISTINCT FROM 'rented' AND p.available IS DISTINCT FROM false
    AND p.country_code=ref.country_code
    AND p.type NOT IN ('bureau','commerce','local_commercial','terrain')
    AND (p.furnished OR p.type IN ('villa_meublee','appartement_meuble','studio','chambre_meublee','maison_meublee'))
    AND public.check_availability(p.id,_check_in,_check_out)
  ORDER BY (p.quartier=ref.quartier) DESC,(p.city IS NOT DISTINCT FROM ref.city) DESC,abs(p.price-ref.price) ASC
  LIMIT GREATEST(1,LEAST(_limit,10))
$$;