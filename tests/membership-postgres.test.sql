\set ON_ERROR_STOP on
begin;
do $$
declare
 org uuid:='10000000-0000-4000-8000-000000000001';
 other uuid:='10000000-0000-4000-8000-000000000002';
 clerk uuid:='20000000-0000-4000-8000-000000000001';
 reviewer uuid:='20000000-0000-4000-8000-000000000002';
 executive uuid:='20000000-0000-4000-8000-000000000003';
 member uuid:='30000000-0000-4000-8000-000000000001';
 app uuid:='40000000-0000-4000-8000-000000000001';
 case_id uuid:='50000000-0000-4000-8000-000000000001';
 d date:=(clock_timestamp() at time zone 'America/Puerto_Rico')::date;
begin
 if has_schema_privilege('authenticated','membership_workflow','USAGE') or has_schema_privilege('anon','membership_workflow','USAGE') or has_function_privilege('service_role','membership_workflow.activate(uuid,uuid,uuid,integer)','EXECUTE') then raise exception 'API_ACCESS_LEAK'; end if;
 insert into organizations values(org),(other);
 insert into test_permissions values(executive,org,'executive.case.decide'),(clerk,org,'executive.case.decide'),(reviewer,org,'memberships.receipt.register'),(executive,other,'executive.case.decide');
 insert into membership_plans values(org,'individual',true,'annual');
 insert into museum_members values(member,org,'PENDING-1','individual','Pendiente',d,(d+interval '1 year')::date-1,50,'TEST-001',null,null);
 insert into executive_cases values(case_id,org,'museum_member',member,'approved');
 insert into membership_workflow.applications(id,organization_id,member_id,request_key,catalog_version,plan_code,expected_cents,currency,state,revision,submitted_by,reviewed_by,reviewed_at,reviewed_member,executive_case_id)
 select app,org,member,'request','v1','individual',5000,'USD','pending_approval',2,clerk,reviewer,clock_timestamp()-interval '1 minute',to_jsonb(m),case_id from museum_members m where m.id=member;
 insert into membership_workflow.beneficiaries values(org,app,1,'Persona ficticia','adult',0);
 insert into membership_workflow.enforced_organizations values(org);
 -- A revoked or mismatched session cannot resolve as the executive actor.
 if membership_workflow.resolve_activation_session(gen_random_uuid(),executive,org) then raise exception 'MISSING_SESSION_ALLOWED';end if;
 insert into auth.sessions values('60000000-0000-4000-8000-000000000001',executive,null);
 if not membership_workflow.resolve_activation_session('60000000-0000-4000-8000-000000000001',executive,org) then raise exception 'VALID_SESSION_REJECTED';end if;
 if membership_workflow.resolve_activation_session('60000000-0000-4000-8000-000000000001',clerk,org) then raise exception 'SESSION_ACTOR_MISMATCH_ALLOWED';end if;
 update auth.sessions set not_after=now()-interval '1 second';
 if membership_workflow.resolve_activation_session('60000000-0000-4000-8000-000000000001',executive,org) then raise exception 'EXPIRED_SESSION_ALLOWED';end if;
 update auth.sessions set not_after=null;
 begin perform membership_workflow.activate_verified(gen_random_uuid(),executive,org,app,2);raise exception 'REVOKED_SESSION_ALLOWED';exception when others then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
 -- Existing API grants do not bypass the trigger or expose private proof.
 grant select,insert,update,delete on public.museum_members to authenticated,service_role;
 set local role authenticated;
 begin update public.museum_members set status='Activo' where id=member;raise exception 'DIRECT_ACTIVATION_ALLOWED';exception when others then if sqlerrm<>'MEMBERSHIP_WORKFLOW_REQUIRED' then raise;end if;end;
 begin delete from public.museum_members where id=member;raise exception 'DIRECT_DELETE_ALLOWED';exception when others then if sqlerrm<>'MEMBERSHIP_DELETE_BLOCKED' then raise;end if;end;
 reset role;
 set local role service_role;
 begin update public.museum_members set status='Activo' where id=member;raise exception 'SERVICE_BYPASS_ALLOWED';exception when others then if sqlerrm<>'MEMBERSHIP_WORKFLOW_REQUIRED' then raise;end if;end;
 reset role;
 -- Non-enrolled organization remains unchanged.
 insert into public.museum_members values(gen_random_uuid(),other,'LEGACY-1','individual','Activo',d,d,50,null,null,null);

 insert into museum_members values('30000000-0000-4000-8000-000000000002',org,'PENDING-2','individual','Pendiente',d,(d+interval '1 year')::date-1,50,null,null,null);
 begin insert into membership_workflow.applications(organization_id,member_id,request_key,catalog_version,plan_code,expected_cents,currency,submitted_by) values(other,'30000000-0000-4000-8000-000000000002','cross-tenant','v1','individual',5000,'USD',clerk);raise exception 'CROSS_TENANT_MEMBER_ALLOWED';exception when foreign_key_violation then null;end;
 begin perform membership_workflow.activate(org,reviewer,app,2);raise exception 'UNAUTHORIZED_ALLOWED';exception when others then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
 begin insert into membership_workflow.beneficiaries values(other,app,1,'Otra persona','adult',0);raise exception 'CROSS_TENANT_ALLOWED'; exception when foreign_key_violation then null;end;
 begin perform membership_workflow.activate(other,executive,app,2);raise exception 'CROSS_TENANT_ALLOWED';exception when others then if sqlerrm<>'NOT_FOUND' then raise;end if;end;
 begin perform membership_workflow.activate(org,clerk,app,2);raise exception 'SELF_APPROVAL_ALLOWED';exception when others then if sqlerrm<>'SELF_APPROVAL' then raise;end if;end;
 begin perform membership_workflow.activate(org,executive,app,2);raise exception 'MISSING_RECEIPT_ALLOWED';exception when others then if sqlerrm<>'RECEIPT_NOT_VERIFIED' then raise;end if;end;
 insert into membership_workflow.verified_receipts(organization_id,application_id,revision,receipt_number,source_reference,amount_cents,currency,verified_by,verified_at) values(org,app,2,'TEST-001','synthetic-source',5000,'USD',reviewer,clock_timestamp()-interval '1 second');
 begin perform membership_workflow.activate(org,executive,app,2);raise exception 'MISSING_DECISION_ALLOWED';exception when others then if sqlerrm<>'EXECUTIVE_APPROVAL_REQUIRED' then raise;end if;end;
 insert into executive_decisions values(gen_random_uuid(),org,case_id,'approve',executive,'approved',clock_timestamp());
 begin
  update museum_members set amount_paid=51 where id=member;raise exception 'ALTERED_MEMBER_ALLOWED';
 exception when others then if sqlerrm<>'MEMBERSHIP_WORKFLOW_REQUIRED' then raise;end if;end;
 begin
  insert into membership_workflow.verified_receipts(organization_id,application_id,revision,receipt_number,source_reference,amount_cents,currency,verified_by) values(org,app,3,' test-001 ','different-source',5000,'USD',reviewer);
  raise exception 'DUPLICATE_RECEIPT_ALLOWED';
 exception when unique_violation then null;end;
 -- Forced failure in the audit write must roll back member, application and sequence together.
 alter table membership_audit_logs add constraint test_audit_fail check(false);
 begin perform membership_workflow.activate(org,executive,app,2);raise exception 'AUDIT_FAILURE_ALLOWED';exception when check_violation then null;end;
 if (select status from museum_members where id=member)<>'Pendiente' or (select state from membership_workflow.applications where id=app)<>'pending_approval' or exists(select 1 from membership_workflow.number_sequences) then raise exception 'ROLLBACK_FAILED';end if;
 alter table membership_audit_logs drop constraint test_audit_fail;
 -- Exercise the same public invoker endpoint with synthetic authenticated JWT claims.
 if has_function_privilege('anon','public.membership_activate_approved(uuid,integer)','EXECUTE') or has_function_privilege('service_role','public.membership_activate_approved(uuid,integer)','EXECUTE') or has_schema_privilege('authenticated','membership_workflow','USAGE') then raise exception 'RPC_GRANTS_LEAK';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',reviewer,'session_id','60000000-0000-4000-8000-000000000001','role','authenticated')::text,true);
 set local role authenticated;
 begin perform public.membership_activate_approved(app,2);raise exception 'WRONG_ACTOR_ALLOWED';exception when others then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
 reset role;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',executive,'session_id',gen_random_uuid(),'role','authenticated')::text,true);
 set local role authenticated;
 begin perform public.membership_activate_approved(app,2);raise exception 'REVOKED_SESSION_RPC_ALLOWED';exception when others then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
 reset role;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',executive,'session_id','60000000-0000-4000-8000-000000000001','role','authenticated')::text,true);
 set local role authenticated;
 begin perform public.membership_activate_approved(gen_random_uuid(),2);raise exception 'UNKNOWN_APP_ALLOWED';exception when others then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
 perform public.membership_activate_approved(app,2);
 reset role;
 if not exists(select 1 from museum_members where id=member and status='Activo' and member_number like 'MEM-%') or not exists(select 1 from membership_workflow.applications where id=app and state='approved' and revision=3) or (select count(*) from membership_audit_logs)<>1 then raise exception 'ACTIVATION_FAILED';end if;
 begin perform membership_workflow.activate(org,executive,app,2);raise exception 'REPLAY_ALLOWED';exception when others then if sqlerrm<>'REVISION_CONFLICT' then raise;end if;end;
end $$;
rollback;
