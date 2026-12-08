-- Dry-run test of the duplicate-listing rules. Run it as a privileged data statement:
-- it creates synthetic listings, then always ends with RAISE EXCEPTION so everything rolls back.
-- Expected message:
--   open_alerts=2 [p2->p1 {location,title}] [p3->p2 {location,title}] publish_blocked=true
--   published_after_distinct=ok reopened_after_distinct=0 same_poster_no_contact=0
--   same_poster_diff_contact=1 open_after_reject=0
-- Replace the two owner ids with any two existing accounts.
DO $$
DECLARE p1 uuid; p2 uuid; p3 uuid; res text := ''; n int; r record; base int;
  a uuid := '5a196527-6e21-444f-9794-edb0eeb811bc'; b uuid := '5a2242ce-c062-4fcb-89d7-803b2ad25d34';
BEGIN
  SELECT count(*) INTO base FROM property_duplicate_alerts WHERE status = 'open';
  INSERT INTO properties(title,type,price,quartier,address,latitude,longitude,bedrooms,owner_id,admin_status,created_at)
    VALUES ('Villa Témoin Zzz Doublon','maison_villa_meublee',50000,'Zogona','Rue 12.45 porte 7',12.4,-1.5,3,a,'pending',now()-interval '4 hours') RETURNING id INTO p1;
  -- another account, same place and same title written differently
  INSERT INTO properties(title,type,price,quartier,address,latitude,longitude,bedrooms,owner_id,admin_status,created_at)
    VALUES ('villa temoin ZZZ doublon!','maison_villa_meublee',55000,'zogona','Ailleurs',12.40005,-1.50005,3,b,'pending',now()-interval '3 hours') RETURNING id INTO p2;
  -- same account as p1, no owner contact yet
  INSERT INTO properties(title,type,price,quartier,address,latitude,longitude,bedrooms,owner_id,admin_status,created_at)
    VALUES ('Villa Témoin Zzz Doublon','maison_villa_meublee',50000,'Zogona','Rue 12.45 porte 7',12.4,-1.5,3,a,'pending',now()-interval '2 hours') RETURNING id INTO p3;
  SELECT count(*) - base INTO n FROM property_duplicate_alerts WHERE status='open'; res := 'open_alerts=' || n;
  FOR r IN SELECT property_id, duplicate_of, reasons FROM property_duplicate_alerts WHERE property_id IN (p1,p2,p3) ORDER BY created_at, id LOOP
    res := res || ' [' || CASE r.property_id WHEN p2 THEN 'p2' WHEN p3 THEN 'p3' ELSE 'p1' END || '->' || CASE r.duplicate_of WHEN p1 THEN 'p1' WHEN p2 THEN 'p2' ELSE 'p3' END || ' ' || r.reasons::text || ']';
  END LOOP;
  BEGIN UPDATE properties SET admin_status='published' WHERE id=p2; res := res || ' publish_blocked=false';
  EXCEPTION WHEN OTHERS THEN res := res || ' publish_blocked=true'; END;
  UPDATE property_duplicate_alerts SET status='distinct' WHERE property_id=p2 AND duplicate_of=p1;
  UPDATE properties SET admin_status='published' WHERE id=p2; res := res || ' published_after_distinct=ok';
  UPDATE properties SET title='villa temoin zzz doublon' WHERE id=p2;
  SELECT count(*) INTO n FROM property_duplicate_alerts WHERE status='open' AND property_id=p2 AND duplicate_of=p1; res := res || ' reopened_after_distinct=' || n;
  SELECT count(*) INTO n FROM property_duplicate_alerts WHERE property_id=p3 AND duplicate_of=p1; res := res || ' same_poster_no_contact=' || n;
  INSERT INTO property_owner_contacts(property_id, phone) VALUES (p1,'+226 70 11 22 33');
  INSERT INTO property_owner_contacts(property_id, phone) VALUES (p3,'70 99 88 77');
  SELECT count(*) INTO n FROM property_duplicate_alerts WHERE status='open' AND property_id=p3 AND duplicate_of=p1; res := res || ' same_poster_diff_contact=' || n;
  UPDATE properties SET admin_status='rejected' WHERE id=p3;
  SELECT count(*) INTO n FROM property_duplicate_alerts WHERE status='open' AND (property_id=p3 OR duplicate_of=p3); res := res || ' open_after_reject=' || n;
  RAISE EXCEPTION 'TEST_RESULT %', res;
END $$;
