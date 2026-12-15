\set ON_ERROR_STOP on
begin;
do $test$
declare org uuid:=gen_random_uuid();clerk uuid:=gen_random_uuid();reviewer uuid:=gen_random_uuid();executive uuid:=gen_random_uuid();s1 uuid:=gen_random_uuid();s2 uuid:=gen_random_uuid();s3 uuid:=gen_random_uuid();a uuid;c uuid;m uuid;q text;plan text;people jsonb;expected bigint;res jsonb;cnt integer;member_ids uuid[]:='{}';
begin
 insert into public.organizations values(org);
 insert into membership_workflow.enforced_organizations values(org);
 insert into public.membership_plans(organization_id,code,is_active,billing_period,price,sibling_price) values(org,'pequenos-melomanos',true,'annual',20,15),(org,'comunidad-especial',true,'annual',25,null);
 insert into public.test_permissions values(clerk,org,'memberships.manage'),(reviewer,org,'memberships.manage'),(reviewer,org,'memberships.receipt.register'),(reviewer,org,'executive.case.submit'),(reviewer,org,'executive.case.review'),(executive,org,'executive.case.decide');
 insert into auth.sessions values(s1,clerk,null),(s2,reviewer,null),(s3,executive,null);
 foreach plan in array array['pequenos-melomanos','comunidad-especial'] loop
  if plan='pequenos-melomanos' then people:='[{"name":"Menor A","kind":"minor","group":0},{"name":"Menor B","kind":"minor","group":0}]';expected:=3500;cnt:=2;
  else people:='[{"name":"Persona Ficticia","kind":"adult","group":0}]';expected:=2500;cnt:=1;end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',clerk,'session_id',s1,'role','authenticated')::text,true);
  set local role authenticated;
  a:=public.membership_submit_request(org,plan,'v1',plan,'Persona','Ficticia','special@example.invalid',people,'{"contactName":"Adulto responsable","consents":{"analytics":true}}');
  if (public.membership_request_status(a)->>'expectedCents')::bigint<>expected then raise exception 'SPECIAL_PRICE';end if;
  reset role;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',reviewer,'session_id',s2,'role','authenticated')::text,true);
  set local role authenticated;
  perform public.membership_record_verified_receipt(a,1,plan||'-1',plan||'-proof',expected);
  begin perform public.membership_review_request(a,1,'eligibility-proof');raise exception 'UNVERIFIED_ELIGIBILITY';exception when others then if sqlerrm<>'SPECIAL_ELIGIBILITY_REQUIRED' then raise;end if;end;
  c:=public.membership_review_request(a,1,'eligibility-proof',true);
  reset role;
  update public.executive_cases set status='approved' where id=c;
  insert into public.executive_decisions values(gen_random_uuid(),org,c,'approve',executive,'approved',clock_timestamp());
  perform set_config('request.jwt.claims',jsonb_build_object('sub',executive,'session_id',s3,'role','authenticated')::text,true);
  set local role authenticated;m:=public.membership_activate_approved(a,2);reset role;member_ids:=array_append(member_ids,m);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',reviewer,'session_id',s2,'role','authenticated')::text,true);
  set local role authenticated;q:=public.membership_issue_credential(org,a);
  res:=public.membership_family_roster(org,q);
  if res->>'planCode'<>plan or jsonb_array_length(res->'beneficiaries')<>cnt then raise exception 'SPECIAL_ROSTER';end if;
  if plan='pequenos-melomanos' then
   begin perform public.membership_admit_family(org,q,gen_random_uuid(),array[1,2],true,false);raise exception 'UNSUPERVISED_MINOR';exception when others then if sqlerrm<>'MINOR_SUPERVISION_REQUIRED' then raise;end if;end;
   res:=public.membership_admit_family(org,q,gen_random_uuid(),array[1,2],true,true);
  else res:=public.membership_admit_family(org,q,gen_random_uuid(),array[1],true,false);end if;
  if res->>'state'<>'admitted' or (res->>'admittedCount')::integer<>cnt then raise exception 'SPECIAL_ADMISSION';end if;
  reset role;
 end loop;
 if (select count(*) from public.membership_attendance where member_id=any(member_ids))<>2 then raise exception 'SPECIAL_VISITS';end if;
end $test$;
rollback;
