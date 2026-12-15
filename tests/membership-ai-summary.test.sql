\set ON_ERROR_STOP on
\ir ../docs/memberships/organization-ai-summary-candidate.sql
begin;
do $test$
declare org uuid:=gen_random_uuid();other uuid:=gen_random_uuid();museum uuid:=gen_random_uuid();actor uuid:=gen_random_uuid();source_actor uuid:=gen_random_uuid();s uuid:=gen_random_uuid();m uuid:=gen_random_uuid();a uuid:=gen_random_uuid();r jsonb;native jsonb;
begin
 insert into public.organizations values(org),(other);
 insert into membership_workflow.enforced_organizations values(org),(other);
 insert into auth.users values(actor,null,null);
 insert into auth.sessions values(s,actor,null);
 insert into public.test_permissions values(actor,org,'memberships.manage');
 insert into public.museo_organization_links values('lonpdmxdvbxuagqxztig',museum,org,'active');
 insert into public.museo_identity_links values('lonpdmxdvbxuagqxztig',source_actor,actor,org,'active');
 insert into public.museum_members(id,organization_id,member_number,plan_code,status,amount_paid) values(m,org,'PRIVATE-TEST','individual','Pendiente',0);
 insert into membership_workflow.applications(id,organization_id,member_id,request_key,catalog_version,plan_code,expected_cents,currency,submitted_by) values(a,org,m,'ai-test','v1','individual',5000,'USD',actor);
 if has_function_privilege('authenticated','public.service_bridge_membership_ai_summary(text,uuid,uuid,integer)','EXECUTE') or has_function_privilege('anon','public.membership_ai_summary(uuid,integer)','EXECUTE') then raise exception 'EXCESS_GRANT';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',actor,'session_id',s)::text,true);
 set local role authenticated;
 native:=public.membership_ai_summary(org,30);
 if native->>'total'<>'1' or native->'counts'->>'pendingReview'<>'1' or native->'counts' is distinct from public.membership_administrative_report(org,30)->'counts' or native ? 'due' or native ? 'organizationId' or native::text like '%PRIVATE-TEST%' then raise exception 'WRONG_SCOPE';end if;
 begin perform public.membership_ai_summary(other,30);raise exception 'FOREIGN_ALLOWED';exception when others then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
 reset role;
 perform set_config('request.jwt.claims','{"role":"service_role"}',true);
 r:=public.service_bridge_membership_ai_summary('lonpdmxdvbxuagqxztig',museum,source_actor,30);
 if r is distinct from native then raise exception 'SUMMARY_DIVERGENCE';end if;
 begin perform public.service_bridge_membership_ai_summary('production',museum,source_actor,30);raise exception 'PRODUCTION_ALLOWED';exception when insufficient_privilege then null;end;
 begin perform public.service_bridge_membership_ai_summary('lonpdmxdvbxuagqxztig',museum,gen_random_uuid(),30);raise exception 'UNMAPPED_ALLOWED';exception when insufficient_privilege then null;end;
 insert into public.museo_identity_links values('lonpdmxdvbxuagqxztig',source_actor,actor,org,'active');
 begin perform public.service_bridge_membership_ai_summary('lonpdmxdvbxuagqxztig',museum,source_actor,30);raise exception 'AMBIGUOUS_ALLOWED';exception when insufficient_privilege then null;end;
 if (select count(*) from membership_workflow.applications where organization_id=org)<>1 or (select count(*) from public.museum_members where organization_id=org)<>1 then raise exception 'WRITE_SIDE_EFFECT';end if;
end $test$;
rollback;
