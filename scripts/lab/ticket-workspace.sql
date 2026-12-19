-- Laboratory API projection; never expose ingest, deposit reference or provider account.
CREATE FUNCTION ticket_lab.workspace() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE m uuid:=ticket_lab.scope(false); actor uuid:=auth.uid();
BEGIN
 RETURN jsonb_build_object('batches',coalesce((SELECT jsonb_agg(jsonb_build_object(
 'id',b.id,'settlement_id',b.settlement_id,'settlement_date',b.settlement_date,'reported_cents',b.reported_cents,
 'status',CASE WHEN r.batch_id IS NOT NULL THEN 'posted' WHEN a.batch_id IS NOT NULL THEN 'approved' ELSE 'pending' END,
 'can_approve',a.batch_id IS NULL AND r.batch_id IS NULL,
 'can_post',a.batch_id IS NOT NULL AND r.batch_id IS NULL AND a.reviewer_id<>actor AND coalesce(public.has_permission('finance.write'),false)
 AND EXISTS(SELECT 1 FROM ticket_lab.accounts ac WHERE ac.provider=b.provider AND ac.provider_account=b.provider_account AND ac.museum_id=m AND ac.enabled)
 AND EXISTS(SELECT 1 FROM ticket_lab.finance_grants g JOIN public.profiles p ON p.id=g.user_id WHERE g.user_id=a.reviewer_id AND g.can_review AND p.museum_id=m),
 'movement_count',coalesce(jsonb_array_length(r.movements),0)
 ) ORDER BY b.settlement_date DESC,b.id) FROM (SELECT * FROM ticket_lab.batches WHERE museum_id=m ORDER BY settlement_date DESC,id LIMIT 100) b
 LEFT JOIN ticket_lab.approvals a ON a.batch_id=b.id LEFT JOIN ticket_lab.receipts r ON r.batch_id=b.id),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION ticket_lab.workspace() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION ticket_lab.workspace() TO authenticated;
-- One isolated synthetic batch for independent-session / UI acceptance.
SELECT ticket_lab.ingest('fixture','acct-a','UI-FIXTURE-001','2026-12-02',1500,
 '[{"id":"ui-adult","kind":"sale","category":"adult","amount_cents":1000,"occurred_on":"2026-12-01"},{"id":"ui-child","kind":"sale","category":"child","amount_cents":500,"occurred_on":"2026-12-01"}]'::jsonb,repeat('a',64));
COMMIT;
