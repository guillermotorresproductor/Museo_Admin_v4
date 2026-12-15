\set ON_ERROR_STOP on
\ir ../docs/memberships/organization-finance-link-candidate.sql
begin;
do $test$
declare
 org uuid:='b1000000-0000-4000-8000-000000000001'; museum uuid:='b2000000-0000-4000-8000-000000000001';
 actor uuid:='b3000000-0000-4000-8000-000000000001'; src uuid:='b4000000-0000-4000-8000-000000000001';
 member uuid:='b5000000-0000-4000-8000-000000000001'; app uuid:='b6000000-0000-4000-8000-000000000001';
 aid uuid:='b7000000-0000-4000-8000-000000000001'; mid uuid:='b8000000-0000-4000-8000-000000000001';
 stage text:='lonpdmxdvbxuagqxztig'; proof jsonb; result jsonb;
begin
 insert into public.organizations values(org);
 insert into membership_workflow.enforced_organizations values(org);
 insert into auth.users values(actor,null,null);
 insert into public.museo_organization_links values(stage,museum,org,'active');
 insert into public.museo_identity_links values(stage,src,actor,org,'active');
 insert into public.test_permissions values(actor,org,'finance.read'),(actor,org,'finance.write'),(actor,org,'memberships.manage');
 insert into public.museum_members(id,organization_id,member_number,plan_code,status,amount_paid) values(member,org,'PENDING-test','individual','Pendiente',50);
 insert into membership_workflow.applications(id,organization_id,member_id,request_key,catalog_version,plan_code,expected_cents,currency,submitted_by)
 values(app,org,member,'test','v1','individual',5000,'USD',actor);
 insert into membership_workflow.verified_receipts(organization_id,application_id,revision,receipt_number,source_reference,amount_cents,currency,verified_by)
 values(org,app,2,'R-001','evidence-001',5000,'USD',actor);
 proof:=jsonb_build_object('state','attested','museumId',museum,'attestationId',aid,'movementId',mid,'receiptNumber','R-001','evidenceReference','evidence-001','currency','USD','amountCents',5000);
 if has_function_privilege('authenticated','public.service_bridge_membership_finance_link(text,uuid,uuid,uuid,jsonb)','EXECUTE') or has_table_privilege('authenticated','membership_workflow.finance_links','INSERT') then raise exception 'EXCESS_GRANT';end if;
 perform set_config('request.jwt.claims','{"role":"authenticated"}',true);
 begin perform public.service_bridge_membership_finance_link(stage,museum,src,app,proof);raise exception 'BROWSER_ALLOWED';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims','{"role":"service_role"}',true);
 begin perform public.service_bridge_membership_finance_link('production',museum,src,app,proof);raise exception 'PRODUCTION_ALLOWED';exception when insufficient_privilege then null;end;
 begin perform public.service_bridge_membership_finance_link(stage,museum,gen_random_uuid(),app,proof);raise exception 'UNLINKED_ACTOR_ALLOWED';exception when insufficient_privilege then null;end;
 begin perform public.service_bridge_membership_finance_link(stage,museum,src,gen_random_uuid(),proof);raise exception 'FOREIGN_APP_ALLOWED';exception when insufficient_privilege then null;end;
 begin perform public.service_bridge_membership_finance_link(stage,museum,src,app,proof||'{"amountCents":4999}');raise exception 'WRONG_AMOUNT_ALLOWED';exception when others then if sqlerrm<>'PROOF_MISMATCH' then raise;end if;end;
 begin perform public.service_bridge_membership_finance_link(stage,museum,src,app,proof||'{"evidenceReference":"other"}');raise exception 'WRONG_EVIDENCE_ALLOWED';exception when others then if sqlerrm<>'PROOF_MISMATCH' then raise;end if;end;
 begin perform public.service_bridge_membership_finance_link(stage,museum,src,app,proof||'{"state":"requires_review"}');raise exception 'VOID_ALLOWED';exception when others then if sqlerrm<>'PROOF_MISMATCH' then raise;end if;end;
 result:=public.service_bridge_membership_finance_link(stage,museum,src,app,proof);
 if result->>'state'<>'linked_requires_live_check' or public.service_bridge_membership_finance_link(stage,museum,src,app,proof) is distinct from result then raise exception 'REPLAY_FAILED';end if;
 begin perform public.service_bridge_membership_finance_link(stage,museum,src,app,proof||jsonb_build_object('movementId',gen_random_uuid()));raise exception 'REPLACEMENT_ALLOWED';exception when sqlstate 'PT409' then null;end;
 if public.service_bridge_membership_finance_recheck(stage,museum,src,app,proof)->>'state'<>'verified_at_check' then raise exception 'RECHECK_FAILED';end if;
 if public.service_bridge_membership_finance_recheck(stage,museum,src,app,proof||'{"state":"requires_review"}')->>'state'<>'requires_review' then raise exception 'VOID_NOT_DETECTED';end if;
 if public.service_bridge_membership_finance_recheck(stage,museum,src,app,proof||jsonb_build_object('attestationId',gen_random_uuid()))->>'state'<>'requires_review' then raise exception 'FOREIGN_PROOF_ALLOWED';end if;
 if (select count(*) from membership_workflow.finance_links)<>1 or (select count(*) from public.membership_audit_logs where member_id=member)<>1 then raise exception 'DUPLICATE_LINK';end if;
 if (select amount_paid from public.museum_members where id=member)<>50 then raise exception 'MEMBER_CHANGED';end if;
 insert into auth.sessions values('b9000000-0000-4000-8000-000000000001',actor,null);
 perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',actor,'session_id','b9000000-0000-4000-8000-000000000001')::text,true);
 set local role authenticated;
 if public.membership_finance_history(org,app)->>'state'<>'linked_requires_live_check' then raise exception 'HISTORY_MISLABELED';end if;
 begin perform public.membership_finance_history(org,gen_random_uuid());raise exception 'FOREIGN_HISTORY_ALLOWED';exception when insufficient_privilege then null;end;
 reset role;
end $test$;
rollback;
