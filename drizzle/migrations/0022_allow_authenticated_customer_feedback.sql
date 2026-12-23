DO $migration$
DECLARE definition text;
BEGIN
  SELECT pg_get_functiondef('public.submit_contact_request(text,text,text,text,text,text,text)'::regprocedure) INTO definition;
  definition := replace(definition,
    'IF s NOT IN (''Réservation'',''Paiement'',''Remboursement ou annulation'',''Publier un bien'',''Problème technique'',''Autre'')',
    'IF s NOT IN (''Réservation'',''Paiement'',''Remboursement ou annulation'',''Publier un bien'',''Problème technique'',''Autre'',''Avis'')');
  definition := replace(definition,
    '  -- Hidden field filled only by automated senders: accept silently, store nothing.',
    E'  IF s = ''Avis'' AND auth.uid() IS NULL THEN\n    RAISE EXCEPTION ''Connectez-vous pour laisser un avis.'';\n  END IF;\n  -- Hidden field filled only by automated senders: accept silently, store nothing.');
  EXECUTE definition;
END $migration$;