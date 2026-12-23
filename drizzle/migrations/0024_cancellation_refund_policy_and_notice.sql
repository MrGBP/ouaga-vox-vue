ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS refund_amount integer,
  ADD COLUMN IF NOT EXISTS refund_details jsonb;
ALTER TABLE public.payments ADD CONSTRAINT payments_refund_amount_check
  CHECK (refund_amount IS NULL OR (refund_amount >= 0 AND refund_amount <= amount));

DO $$
DECLARE _c text;
BEGIN
  SELECT conname INTO _c FROM pg_constraint
    WHERE conrelid = 'public.receipts'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) LIKE '%payment_ack%';
  IF _c IS NOT NULL THEN EXECUTE format('ALTER TABLE public.receipts DROP CONSTRAINT %I', _c); END IF;
END $$;
ALTER TABLE public.receipts ADD CONSTRAINT receipts_kind_check
  CHECK (kind = ANY (ARRAY['payment_ack'::text, 'booking_confirmation'::text, 'cancellation'::text]));

CREATE OR REPLACE FUNCTION private.cancellation_terms(r public.public_reservations, _at timestamptz DEFAULT now())
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE _paid int; _fee int; _time time; _arrival timestamptz; _hours numeric; _pct numeric := 0; _reason text; _refund int := 0; t jsonb;
BEGIN
  SELECT amount INTO _paid FROM public.payments
    WHERE reservation_id = r.id AND status = 'simulated_validated' ORDER BY created_at DESC LIMIT 1;
  _paid := COALESCE(_paid, 0);
  _fee := LEAST(_paid, GREATEST(0, COALESCE(NULLIF(r.price_snapshot->>'service_fee','')::numeric, 0)))::int;
  IF COALESCE(r.price_snapshot->>'arrival_time','') ~ '^\d{2}:\d{2}$' THEN
    _time := (r.price_snapshot->>'arrival_time')::time;
  ELSE
    BEGIN
      SELECT check_in_time INTO _time FROM public.get_stay_rules(r.property_id::uuid);
    EXCEPTION WHEN OTHERS THEN _time := NULL;
    END;
  END IF;
  _time := COALESCE(_time, '14:00'::time);
  _arrival := (r.check_in + _time) AT TIME ZONE 'Africa/Ouagadougou';
  _hours := EXTRACT(EPOCH FROM (_arrival - _at)) / 3600.0;
  IF _paid = 0 THEN
    _reason := 'unpaid';
  ELSIF r.status <> 'confirmed' THEN
    _reason := 'before_confirmation'; _pct := 100; _refund := _paid;
  ELSE
    _reason := 'policy';
    FOR t IN SELECT x FROM jsonb_array_elements(public.setting_value('cancellation_policy',
        '[{"from_hours":48,"refund_pct":100},{"from_hours":24,"refund_pct":50}]'::jsonb)) x
      ORDER BY (x->>'from_hours')::numeric DESC LOOP
      IF _hours >= (t->>'from_hours')::numeric THEN _pct := (t->>'refund_pct')::numeric; EXIT; END IF;
    END LOOP;
    _pct := LEAST(100, GREATEST(0, _pct));
    _refund := round((_paid - _fee) * _pct / 100);
  END IF;
  RETURN jsonb_build_object('reason', _reason, 'paid', _paid, 'service_fee', _fee, 'refund_pct', _pct,
    'refund_amount', _refund, 'retained', _paid - _refund, 'hours_before', round(_hours, 1),
    'arrival_at', _arrival, 'decided_at', _at);
END $function$;
REVOKE ALL ON FUNCTION private.cancellation_terms(public.public_reservations, timestamptz) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.cancellation_quote(_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE r public.public_reservations;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connexion requise'; END IF;
  SELECT * INTO r FROM public.public_reservations WHERE id = _id AND user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Réservation introuvable'; END IF;
  RETURN private.cancellation_terms(r) || jsonb_build_object('cancellable',
    r.status IN ('awaiting_payment','pending','paid_awaiting_owner') OR (r.status = 'confirmed' AND r.check_in > current_date));
END $function$;
REVOKE ALL ON FUNCTION public.cancellation_quote(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancellation_quote(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.issue_receipt(_reservation_id uuid, _kind text, _supersedes uuid DEFAULT NULL::uuid, _reason text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE r public.public_reservations; p public.payments; pr record; op jsonb; _id uuid; _ver int; _num text; _sim boolean;
BEGIN
  SELECT * INTO r FROM public.public_reservations WHERE id = _reservation_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Réservation introuvable'; END IF;
  IF _supersedes IS NULL THEN
    SELECT id INTO _id FROM public.receipts WHERE reservation_id = _reservation_id AND kind = _kind ORDER BY version DESC LIMIT 1;
    IF FOUND THEN RETURN _id; END IF;
  END IF;
  SELECT * INTO p FROM public.payments WHERE reservation_id = _reservation_id
    AND status IN ('simulated_validated','simulated_refunded','awaiting_real_verification') ORDER BY created_at DESC LIMIT 1;
  SELECT id, title, quartier, city INTO pr FROM public.properties WHERE id::text = r.property_id;
  SELECT x INTO op FROM jsonb_array_elements(public.payment_operators()) x WHERE x->>'code' = p.operator;
  SELECT COALESCE(max(version),0)+1 INTO _ver FROM public.receipts WHERE reservation_id = _reservation_id AND kind = _kind;
  _sim := COALESCE(p.mode,'SIMULATION') = 'SIMULATION';
  _num := CASE _kind WHEN 'payment_ack' THEN 'ACK-' WHEN 'cancellation' THEN 'ANN-' ELSE 'CONF-' END
    || to_char(now(),'YYYYMMDD') || '-' || upper(substr(md5(random()::text || clock_timestamp()::text),1,6));
  INSERT INTO public.receipts(receipt_number, kind, version, supersedes_id, correction_reason, reservation_id, payment_id, user_id, property_id, mode, content, issued_by)
  VALUES (_num, _kind, _ver, _supersedes, _reason, r.id, p.id, r.user_id, COALESCE(pr.id, r.property_id::uuid), COALESCE(p.mode,'SIMULATION'),
    jsonb_build_object(
      'platform','SapSapHouse',
      'status_label', CASE WHEN _kind = 'cancellation' AND _sim THEN 'JUSTIFICATIF DE REMBOURSEMENT SIMULÉ — MODE TEST'
                           WHEN _kind = 'cancellation' THEN 'JUSTIFICATIF DE REMBOURSEMENT'
                           WHEN _sim THEN 'JUSTIFICATIF DE PAIEMENT SIMULÉ — MODE TEST' ELSE 'JUSTIFICATIF DE PAIEMENT' END,
      'document_title', CASE _kind WHEN 'payment_ack' THEN 'Accusé de paiement'
                                   WHEN 'cancellation' THEN 'Avis d''annulation et de remboursement'
                                   ELSE 'Confirmation définitive de réservation' END,
      'reservation_ref', r.confirmation_number,
      'reservation_status', r.status,
      'property_id', COALESCE(pr.id::text, r.property_id),
      'property_title', COALESCE(pr.title, r.property_title),
      'quartier', COALESCE(pr.quartier, r.property_quartier),
      'city', pr.city,
      'client_name', r.user_name,
      'client_phone', r.user_phone,
      'check_in', r.check_in, 'check_out', r.check_out, 'nights', r.nights, 'guests', r.guests_count,
      'price_detail', r.price_snapshot,
      'subtotal', COALESCE((r.price_snapshot->>'subtotal')::numeric, r.total_price),
      'discount', COALESCE((r.price_snapshot->>'discount')::numeric, 0),
      'total', r.total_price,
      'currency','FCFA',
      'operator', p.operator,
      'operator_name', op->>'name',
      'receiver_number', p.receiver_number,
      'transaction_ref', p.transaction_ref,
      'payment_status', p.status,
      'payment_validated_at', p.validated_at,
      'owner_confirmed_at', CASE WHEN _kind='booking_confirmation' THEN r.owner_decision_at END
    ) || CASE WHEN _kind = 'cancellation' THEN jsonb_build_object(
      'refund', p.refund_details,
      'refund_amount', COALESCE(p.refund_amount, 0),
      'refunded_at', p.refunded_at) ELSE '{}'::jsonb END, auth.uid())
  RETURNING id INTO _id;
  RETURN _id;
END $function$;

CREATE OR REPLACE FUNCTION public.cancel_my_reservation(_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE r public.public_reservations; _t jsonb; _refund int; _receipt uuid;
BEGIN
  SELECT * INTO r FROM public.public_reservations WHERE id=_id AND user_id=auth.uid() FOR UPDATE;
  IF NOT FOUND OR NOT (r.status IN ('awaiting_payment','pending','paid_awaiting_owner') OR (r.status='confirmed' AND r.check_in > current_date)) THEN
    RAISE EXCEPTION 'Réservation introuvable ou non annulable'; END IF;
  _t := private.cancellation_terms(r);
  _refund := (_t->>'refund_amount')::int;
  UPDATE public.payments SET status='cancelled', updated_at=now()
    WHERE reservation_id=_id AND status IN ('initiated','awaiting_confirmation','otp_incorrect');
  UPDATE public.payments SET
      status = CASE WHEN _refund > 0 THEN 'simulated_refunded' ELSE status END,
      refunded_at = CASE WHEN _refund > 0 THEN now() END,
      refund_amount = _refund, refund_details = _t, updated_at = now()
    WHERE reservation_id=_id AND status='simulated_validated';
  UPDATE public.public_reservations SET status='cancelled', updated_at=now() WHERE id=_id;
  IF (_t->>'paid')::int > 0 THEN
    _receipt := public.issue_receipt(_id, 'cancellation');
    PERFORM public.emit_notification(r.user_id, 'payments', 'refund_decided',
      CASE WHEN _refund > 0 THEN 'Remboursement simulé · ' || _refund || ' FCFA' ELSE 'Annulation sans remboursement' END,
      CASE WHEN _t->>'reason' = 'before_confirmation' THEN 'Annulation avant confirmation : remboursement intégral (simulation).'
           WHEN _refund > 0 THEN 'Barème appliqué : ' || (_t->>'refund_pct') || ' % du séjour (simulation). Votre avis d''annulation est disponible.'
           ELSE 'Annulation à moins de 24 h de l''arrivée : aucun remboursement selon le barème. Votre avis d''annulation est disponible.' END,
      'normal', 'receipt', _receipt::text, '/recu/' || _receipt, jsonb_build_object('reservation_id', _id, 'receipt_id', _receipt) || _t);
  END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.owner_decide_reservation(_id uuid, _accept boolean, _reason text DEFAULT NULL::text)
 RETURNS public_reservations
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _uid uuid := auth.uid(); r public.public_reservations;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Connexion requise'; END IF;
  SELECT * INTO r FROM public.public_reservations WHERE id = _id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Réservation introuvable'; END IF;
  IF NOT (public.is_property_owner(_uid, r.property_id::uuid) OR public.has_role(_uid,'admin')) THEN RAISE EXCEPTION 'Accès refusé'; END IF;
  IF r.status <> 'paid_awaiting_owner' THEN RAISE EXCEPTION 'Cette réservation n''attend pas de décision'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.payments WHERE reservation_id = r.id AND status = 'simulated_validated') THEN
    RAISE EXCEPTION 'Aucun paiement simulé validé pour cette réservation'; END IF;
  IF _accept THEN
    UPDATE public.public_reservations SET status='confirmed', owner_decision_at=now(), updated_at=now() WHERE id = r.id RETURNING * INTO r;
    PERFORM public.issue_receipt(r.id, 'booking_confirmation');
  ELSE
    UPDATE public.payments SET status='simulated_refunded', refunded_at=now(), updated_at=now(), refund_amount = amount,
        refund_details = jsonb_build_object('reason','refused','paid',amount,'service_fee',0,'refund_pct',100,
          'refund_amount',amount,'retained',0,'decided_at',now())
      WHERE reservation_id = r.id AND status='simulated_validated';
    UPDATE public.public_reservations SET status='refused', owner_decision_at=now(), refusal_reason=NULLIF(trim(coalesce(_reason,'')),''), updated_at=now()
      WHERE id = r.id RETURNING * INTO r;
    PERFORM public.issue_receipt(r.id, 'cancellation');
  END IF;
  RETURN r;
END $function$;

DO $$
DECLARE _def text; _old text := '''. Remboursement simulé enregistré.'''; _new text := '''. Le détail du remboursement figure dans votre avis d''''annulation.''';
BEGIN
  SELECT pg_get_functiondef('public.notify_public_reservation_change()'::regprocedure) INTO _def;
  IF position(_old in _def) = 0 THEN RAISE EXCEPTION 'cancellation wording not found'; END IF;
  EXECUTE replace(_def, _old, _new);
END $$;