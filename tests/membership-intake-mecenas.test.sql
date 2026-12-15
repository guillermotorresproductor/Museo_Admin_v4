\set ON_ERROR_STOP on
begin;
do $test$
declare org uuid:=gen_random_uuid();clerk uuid:=gen_random_uuid();reviewer uuid:=gen_random_uuid();executive uuid:=gen_random_uuid();s1 uuid:=gen_random_uuid();s2 uuid:=gen_random_uuid();s3 uuid:=gen_random_uuid();a uuid;c uuid;m uuid;req uuid:=gen_random_uuid();people jsonb:='[{"name":"Representante ficticio","kind":"adult","group":0}]';contact jsonb:='{"organizationName":"Entidad ficticia","mecenasAgreement":{"agreementReference":"AG-TEST-1","benefitsReference":"ANEXO-TEST-1","amountCents":3000000}}';
begin
 insert into public.organizations values(org);
 insert into membership_workflow.enforced_organizations values(org);
 insert into public.membership_plans(organization_id,code,is_active,billing_period,price) values(org,'mecenas-musical',true,'annual_from',25000);
 insert into public.test_permissions values(clerk,org,'memberships.manage'),(reviewer,org,'memberships.manage'),(reviewer,org,'memberships.receipt.register'),(reviewer,org,'executive.case.submit'),(reviewer,org,'executive.case.review'),(executive,org,'executive.case.decide'),(executive,org,'memberships.manage');
 insert into auth.sessions values(s1,clerk,null),(s2,reviewer,null),(s3,executive,null);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',clerk,'session_id',s1,'role','authenticated')::text,true);set local role authenticated;
 begin perform public.membership_submit_request(org,'below-min','v1','mecenas-musical','Persona','Ficticia','test@example.invalid',people,jsonb_set(contact,'{mecenasAgreement,amountCents}','2499999'));raise exception 'UNDER_MINIMUM';exception when others then if sqlerrm<>'INVALID_MECENAS_AGREEMENT' then raise;end if;end;
 a:=public.membership_submit_request(org,'mecenas','v1','mecenas-musical','Persona','Ficticia','test@example.invalid',people,contact);
 if (public.membership_request_status(a)->>'expectedCents')::bigint<>3000000 then raise exception 'MECENAS_AMOUNT';end if;
 begin perform public.membership_submit_request(org,'duplicate','v1','mecenas-musical','Persona','Ficticia','test@example.invalid',people,contact);raise exception 'REUSED_AGREEMENT';exception when unique_violation then null;end;
 begin perform public.membership_verify_mecenas(org,a,req,'signed-proof',true);raise exception 'CLERK_VERIFIED';exception when others then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
 reset role;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',reviewer,'session_id',s2,'role','authenticated')::text,true);set local role authenticated;
 begin perform public.membership_record_verified_receipt(a,1,'MEC-1','mec-proof',3000000);raise exception 'UNVERIFIED_AGREEMENT_RECEIPT';exception when others then if sqlerrm<>'MECENAS_AGREEMENT_REQUIRED' then raise;end if;end;
 reset role;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',executive,'session_id',s3,'role','authenticated')::text,true);set local role authenticated;
 if public.membership_verify_mecenas(org,a,req,'signed-proof',true)->>'verified'<>'true' then raise exception 'VERIFICATION_FAILED';end if;
 if public.membership_verify_mecenas(org,a,req,'signed-proof',true)->>'verified'<>'true' then raise exception 'VERIFICATION_REPLAY_FAILED';end if;
 reset role;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',reviewer,'session_id',s2,'role','authenticated')::text,true);set local role authenticated;
 perform public.membership_record_verified_receipt(a,1,'MEC-1','mec-proof',3000000);
 c:=public.membership_review_request(a,1,'review-proof');reset role;
 update public.executive_cases set status='approved' where id=c;
 insert into public.executive_decisions values(gen_random_uuid(),org,c,'approve',executive,'approved',clock_timestamp());
 perform set_config('request.jwt.claims',jsonb_build_object('sub',executive,'session_id',s3,'role','authenticated')::text,true);set local role authenticated;
 m:=public.membership_activate_approved(a,2);
 if public.membership_mecenas_status(org,a)->>'permanentRecognition'<>'true' then raise exception 'RECOGNITION_NOT_RECORDED';end if;
 begin perform public.membership_issue_credential(org,a);raise exception 'AUTOMATIC_ACCESS';exception when others then if sqlerrm<>'CREDENTIAL_NOT_ELIGIBLE' then raise;end if;end;
 reset role;
 if (select count(*) from membership_workflow.mecenas_agreement_verifications where application_id=a)<>1 or (select count(*) from membership_workflow.verified_receipts where application_id=a)<>1 or (select amount_paid from public.museum_members where id=m)<>30000 then raise exception 'MECENAS_INTEGRITY';end if;
end $test$;
rollback;
