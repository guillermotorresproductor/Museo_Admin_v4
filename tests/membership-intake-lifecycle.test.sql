\set ON_ERROR_STOP on
begin;
do $test$
declare org uuid:=gen_random_uuid();u uuid:=gen_random_uuid();sid uuid:=gen_random_uuid();a uuid;m uuid;req uuid:=gen_random_uuid();r jsonb;
begin
 insert into public.organizations values(org);
 insert into membership_workflow.enforced_organizations values(org);
 insert into public.membership_plans(organization_id,code,is_active,billing_period,price) values(org,'individual',true,'annual',50);
 insert into public.test_permissions values(u,org,'memberships.manage'),(u,org,'memberships.receipt.register'),(u,org,'executive.case.submit'),(u,org,'executive.case.review');
 insert into auth.sessions values(sid,u,null);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'session_id',sid,'role','authenticated')::text,true);
 set local role authenticated;
 a:=public.membership_submit_request(org,'cancel-test','v1','individual','Persona','Ficticia','cancel@example.invalid','[{"name":"Persona Ficticia","kind":"adult","group":0}]','{"consents":{"email":true}}');
 r:=public.membership_cancel_unpaid(org,a,1,req,'Solicitud retirada',true);
 if r->>'state'<>'cancelled' or public.membership_cancel_unpaid(org,a,1,req,'Solicitud retirada',true) is distinct from r or public.membership_request_status(a)->>'state'<>'cancelled' then raise exception 'CANCELLATION_FAILED';end if;
 begin perform public.membership_record_verified_receipt(a,1,'CANCEL-1','cancel-proof',5000);raise exception 'CANCELLED_RECEIPT_ALLOWED';exception when others then if sqlerrm<>'REVISION_CONFLICT' then raise;end if;end;
 begin perform public.membership_review_request(a,1,'cancel-review');raise exception 'CANCELLED_REVIEW_ALLOWED';exception when others then if sqlerrm<>'REVISION_CONFLICT' then raise;end if;end;
 if public.membership_withdraw_consent(org,a,gen_random_uuid(),array['email'],'privacy-request',true)->>'email'<>'false' then raise exception 'CANCELLED_PRIVACY_BLOCKED';end if;
 reset role;
 select member_id into m from membership_workflow.applications where id=a;
 if not exists(select 1 from public.museum_members where id=m and status='Inactivo' and amount_paid=0) or (select count(*) from membership_workflow.application_cancellations where application_id=a)<>1 then raise exception 'CANCELLATION_SIDE_EFFECT';end if;
 set local role authenticated;
 a:=public.membership_submit_request(org,'paid-cancel-test','v1','individual','Persona','Ficticia','paid@example.invalid','[{"name":"Persona Ficticia","kind":"adult","group":0}]','{}');
 perform public.membership_record_verified_receipt(a,1,'PAID-1','paid-proof',5000);
 begin perform public.membership_cancel_unpaid(org,a,1,gen_random_uuid(),'Solicitud retirada',true);raise exception 'PAID_CANCELLATION_ALLOWED';exception when others then if sqlerrm<>'CANCELLATION_REVIEW_REQUIRED' then raise;end if;end;
 reset role;
 if (select count(*) from membership_workflow.verified_receipts where application_id=a)<>1 then raise exception 'RECEIPT_LOST';end if;
end $test$;
rollback;
