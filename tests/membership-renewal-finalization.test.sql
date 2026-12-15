\set ON_ERROR_STOP on
begin;
do $test$
declare
 org uuid:=gen_random_uuid(); museum uuid:=gen_random_uuid(); actor uuid:=gen_random_uuid(); src uuid:=gen_random_uuid(); clerk uuid:=gen_random_uuid(); reviewer uuid:=gen_random_uuid(); executive uuid:=gen_random_uuid();
 ss uuid:=gen_random_uuid(); member uuid:=gen_random_uuid(); app uuid:=gen_random_uuid(); original_case uuid:=gen_random_uuid(); intent uuid:=gen_random_uuid(); case_id_value uuid:=gen_random_uuid();
 today date:=(clock_timestamp() at time zone 'America/Puerto_Rico')::date; old_end date; old_start date;
 snapshot jsonb; plan_snapshot jsonb; proof jsonb; result jsonb; att uuid:=gen_random_uuid(); movement uuid:=gen_random_uuid();
begin
 old_end:=today-1;old_start:=(today-interval '1 year')::date;
 insert into public.organizations values(org);
 insert into membership_workflow.enforced_organizations values(org);
 insert into auth.users values(actor,null,null);
 insert into auth.sessions values(ss,reviewer,null);
 insert into public.museo_organization_links values('lonpdmxdvbxuagqxztig',museum,org,'active');
 insert into public.museo_identity_links values('lonpdmxdvbxuagqxztig',src,actor,org,'active');
 insert into public.test_permissions values(actor,org,'finance.read'),(actor,org,'finance.write'),(actor,org,'memberships.manage'),(reviewer,org,'memberships.manage'),(reviewer,org,'memberships.receipt.register'),(executive,org,'executive.case.decide');
 insert into public.membership_plans(organization_id,code,is_active,billing_period,price) values(org,'individual',true,'annual',50);
 select to_jsonb(p) into plan_snapshot from public.membership_plans p where organization_id=org and code='individual';
 insert into public.museum_members(id,organization_id,member_number,plan_code,status,start_date,expiration_date,amount_paid,municipal_receipt_number,executive_case_id,first_name,last_name)
 values(member,org,'PENDING-OLD','individual','Pendiente',old_start,old_end,50,'ORIGINAL-RECEIPT',original_case,'Persona','Ficticia');
 select to_jsonb(m) into snapshot from public.museum_members m where id=member;
 insert into public.executive_cases values(original_case,org,'museum_member',member,'approved');
 insert into membership_workflow.applications(id,organization_id,member_id,request_key,catalog_version,plan_code,expected_cents,currency,state,revision,submitted_by,reviewed_by,reviewed_at,reviewed_member,executive_case_id,approved_by,approved_at,assigned_member_number,effective_start,effective_end)
 values(app,org,member,'old','v1','individual',5000,'USD','approved',3,clerk,reviewer,now()-interval '1 year',snapshot,original_case,executive,now()-interval '1 year','MEM-OLD-001',old_start,old_end);
 insert into membership_workflow.verified_receipts(organization_id,application_id,revision,receipt_number,source_reference,amount_cents,currency,verified_by) values(org,app,2,'ORIGINAL-RECEIPT','original-evidence',5000,'USD',reviewer);
 update public.museum_members set status='Activo',member_number='MEM-OLD-001',updated_by=executive where id=member;
 select to_jsonb(m) into snapshot from public.museum_members m where id=member;
 insert into membership_workflow.renewal_policies(organization_id,plan_code,version,lead_days,approved_by,approved_at,activation_rule) values(org,'individual','test',30,executive,now(),'after_expiration_from_confirmation');
 insert into membership_workflow.renewal_intents(id,organization_id,application_id,member_id,previous_expiration_date,plan_code,policy_version,expected_cents,plan_snapshot,member_snapshot,requested_by)
 values(intent,org,app,member,old_end,'individual','test',5000,plan_snapshot,snapshot,clerk);
 insert into membership_workflow.renewal_receipts(organization_id,intent_id,receipt_number,source_reference,amount_cents,currency,verified_by) values(org,intent,'NEW-RECEIPT','new-evidence',5000,'USD',reviewer);
 insert into public.executive_cases values(case_id_value,org,'membership_renewal_intent',intent,'approved');
 insert into membership_workflow.renewal_reviews(organization_id,intent_id,case_id,review_reference,reviewed_by) values(org,intent,case_id_value,'review-test',reviewer);
 insert into public.executive_decisions values(gen_random_uuid(),org,case_id_value,'approve',executive,'approved',clock_timestamp());
 proof:=jsonb_build_object('state','attested','museumId',museum,'receiptNumber','NEW-RECEIPT','evidenceReference','new-evidence','currency','USD','amountCents',5000,'attestationId',att,'movementId',movement);
 perform set_config('request.jwt.claims','{"role":"service_role"}',true);
 begin perform public.service_bridge_membership_finalize_renewal('production',museum,src,intent,proof);raise exception 'PRODUCTION_ALLOWED';exception when insufficient_privilege then null;end;
 begin perform public.service_bridge_membership_finalize_renewal('lonpdmxdvbxuagqxztig',museum,src,intent,proof||'{"amountCents":4999}');raise exception 'WRONG_PROOF_ALLOWED';exception when others then if sqlerrm<>'PROOF_MISMATCH' then raise;end if;end;
 -- First payment already used the same movement; a different receipt must not claim it.
 insert into membership_workflow.finance_links(organization_id,application_id,receipt_revision,source_project,source_museum,attestation_id,movement_id,receipt_number,amount_cents,linked_by,source_actor)
 values(org,app,2,'lonpdmxdvbxuagqxztig',museum,gen_random_uuid(),movement,'ORIGINAL-RECEIPT',5000,actor,src);
 begin perform public.service_bridge_membership_finalize_renewal('lonpdmxdvbxuagqxztig',museum,src,intent,proof);raise exception 'MOVEMENT_REUSED';exception when sqlstate 'PT409' then null;end;
 if (select to_jsonb(m) from public.museum_members m where id=member) is distinct from snapshot then raise exception 'FAILED_RENEWAL_CHANGED_MEMBER';end if;
 movement:=gen_random_uuid();proof:=proof||jsonb_build_object('movementId',movement);
 if public.service_bridge_membership_finance_target('lonpdmxdvbxuagqxztig',museum,src,proof)->>'targetId' is distinct from intent::text or public.service_bridge_membership_finance_target('lonpdmxdvbxuagqxztig',museum,src,proof)->'actions' is distinct from '["renewal"]'::jsonb then raise exception 'RENEWAL_TARGET_FAILED';end if;
 result:=public.service_bridge_membership_finalize_renewal('lonpdmxdvbxuagqxztig',museum,src,intent,proof);
 if result->>'state'<>'renewed' or public.service_bridge_membership_finalize_renewal('lonpdmxdvbxuagqxztig',museum,src,intent,proof) is distinct from result then raise exception 'RENEWAL_REPLAY_FAILED';end if;
 if public.service_bridge_membership_finance_target('lonpdmxdvbxuagqxztig',museum,src,proof)->>'state'<>'completed' then raise exception 'COMPLETED_TARGET_FAILED';end if;
 if public.service_bridge_membership_finance_target('lonpdmxdvbxuagqxztig',museum,src,proof||'{"state":"requires_review"}')->>'state'<>'requires_review' then raise exception 'VOID_COMPLETION_TARGET_FAILED';end if;
 if (select count(*) from public.membership_renewals where member_id=member)<>1 or (select count(*) from membership_workflow.renewal_completions where intent_id=intent)<>1 then raise exception 'RENEWAL_DUPLICATED';end if;
 if not exists(select 1 from public.museum_members m where id=member and member_number='MEM-OLD-001' and municipal_receipt_number='ORIGINAL-RECEIPT' and amount_paid=50 and start_date=today and expiration_date=(today+interval '1 year')::date-1) then raise exception 'MEMBER_RENEWAL_WRONG';end if;
 begin update public.membership_renewals set amount_paid=99 where member_id=member;raise exception 'DIRECT_HISTORY_EDIT';exception when others then if sqlerrm<>'RENEWAL_HISTORY_IMMUTABLE' then raise;end if;end;
 begin update public.museum_members set expiration_date=expiration_date+1 where id=member;raise exception 'DIRECT_TERM_EDIT';exception when others then if sqlerrm<>'MEMBERSHIP_WORKFLOW_REQUIRED' then raise;end if;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',reviewer,'session_id',ss,'role','authenticated')::text,true);
 set local role authenticated;
 if public.membership_renewal_review_state(org,intent)->>'state'<>'completed' or public.membership_renewal_review_state(org,intent)->>'historyId' is distinct from result->>'historyId' then raise exception 'COMPLETED_STATE_WRONG';end if;
 reset role;
 if has_function_privilege('authenticated','public.service_bridge_membership_finalize_renewal(text,uuid,uuid,uuid,jsonb)','EXECUTE') then raise exception 'EXCESS_GRANT';end if;
end $test$;
rollback;
