\set ON_ERROR_STOP on
begin;
do $test$
declare
 token1 text; token2 text;
 org uuid:='71000000-0000-4000-8000-000000000001';
 other uuid:='71000000-0000-4000-8000-000000000002';
 clerk uuid:='72000000-0000-4000-8000-000000000001';
 reviewer uuid:='72000000-0000-4000-8000-000000000002';
 executive uuid:='72000000-0000-4000-8000-000000000003';
 s1 uuid:='73000000-0000-4000-8000-000000000001';
 s2 uuid:='73000000-0000-4000-8000-000000000002';
 s3 uuid:='73000000-0000-4000-8000-000000000003';
 aid uuid; mid uuid; cid uuid; result uuid;
 approval_date date:=(clock_timestamp() at time zone 'America/Puerto_Rico')::date-2;
 contact jsonb:='{"contactName":"Contacto ficticio","phone":"787-555-0100","consents":{"email":true,"sms":false,"analytics":true}}';
 people jsonb:='[{"name":"Persona ficticia","kind":"adult","group":0}]';
begin
 insert into organizations values(org),(other);
 insert into membership_workflow.enforced_organizations values(org),(other);
 insert into membership_plans(organization_id,code,is_active,billing_period,price) values(org,'individual',true,'annual',50);
 insert into test_permissions values(clerk,org,'memberships.manage'),(reviewer,org,'memberships.manage'),(reviewer,org,'memberships.receipt.register'),(reviewer,org,'executive.case.submit'),(reviewer,org,'executive.case.review'),(executive,org,'executive.case.decide');
 insert into auth.sessions values(s1,clerk,null),(s2,reviewer,null),(s3,executive,null);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',clerk,'session_id',s1,'role','authenticated')::text,true);
 set local role authenticated;
 begin perform public.membership_submit_request(other,'key','v1','individual','Ficticio','Uno','test@example.invalid',people,contact);raise exception 'CROSS_TENANT_ALLOWED';exception when others then if sqlerrm<>'FORBIDDEN' then raise;end if;end;

 if public.membership_recover_request(org,'lost-key',false)->>'state'<>'not_found' then raise exception 'RECOVERY_MISSING_WRONG';end if;
 if public.membership_recover_request(org,'lost-key',true)->>'state'<>'closed' then raise exception 'RECOVERY_CLOSE_WRONG';end if;
 begin perform public.membership_submit_request(org,'lost-key','v1','individual','Ficticio','Uno','test@example.invalid',people,contact);raise exception 'LATE_WRITE_ALLOWED';exception when others then if sqlerrm<>'REQUEST_CLOSED' then raise;end if;end;
 begin perform public.membership_recover_request(other,'lost-key',true);raise exception 'CROSS_CLOSE_ALLOWED';exception when others then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
 aid:=public.membership_submit_request(org,'key','v1','individual','Ficticio','Uno','test@example.invalid',people,contact);
 begin perform public.membership_issue_credential(org,aid);raise exception 'PENDING_CREDENTIAL_ALLOWED';exception when others then if sqlerrm<>'CREDENTIAL_NOT_ELIGIBLE' then raise;end if;end;
 if public.membership_recover_request(org,'key',true)->>'applicationId' is distinct from aid::text then raise exception 'COMMITTED_REQUEST_LOST';end if;
 if jsonb_array_length(public.membership_native_workspace(org)->'applications')<>1 or public.membership_native_workspace(org)->'plans'->0->>'code'<>'individual' then raise exception 'WORKSPACE_WRONG';end if;
 begin perform public.membership_native_workspace(other);raise exception 'CROSS_WORKSPACE_ALLOWED';exception when others then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
 if (public.membership_request_status(aid)->>'paidCents')::integer<>0 or public.membership_request_status(aid)->>'state'<>'pending_review' then raise exception 'STATUS_WRONG';end if;
 begin perform public.membership_request_status(gen_random_uuid());raise exception 'UNKNOWN_STATUS_ALLOWED';exception when others then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
 if public.membership_submit_request(org,'key','v1','individual','Ficticio','Uno','test@example.invalid',people,contact) is distinct from aid then raise exception 'REPLAY_FAILED';end if;
 begin perform public.membership_submit_request(org,'key','v1','individual','Otro','Uno','test@example.invalid',people,contact);raise exception 'KEY_REUSE_ALLOWED';exception when others then if sqlerrm<>'REQUEST_KEY_CONFLICT' then raise;end if;end;
 begin perform public.membership_submit_request(org,'bad-consent','v1','individual','Ficticio','Uno','test@example.invalid',people,'{"consents":{"email":"true"}}');raise exception 'INVALID_CONSENT_ALLOWED';exception when others then if sqlerrm<>'INVALID_CONSENT' then raise;end if;end;
 begin perform public.membership_record_verified_receipt(aid,1,'TEST-002','synthetic-evidence',5000);raise exception 'UNAUTHORIZED_RECEIPT_ALLOWED';exception when others then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
 reset role;
 select member_id into mid from membership_workflow.applications where id=aid;
 -- Simulate an intake five days ago, before an approval two days ago.
 update museum_members set start_date=approval_date-3,expiration_date=((approval_date-3)+interval '1 year')::date-1 where id=mid;
 update membership_workflow.applications set submitted_member=(select to_jsonb(m) from museum_members m where id=mid) where id=aid;
 if (select amount_paid from museum_members where id=mid)<>0 then raise exception 'UNPAID_REVENUE';end if;
 if not exists(select 1 from museum_members where id=mid and phone='787-555-0100' and email_consent and not sms_consent and analytics_consent and consent_updated_at is not null) or not exists(select 1 from membership_workflow.applications where id=aid and submitted_payload->'contact'->>'contactName'='Contacto ficticio') then raise exception 'CONTACT_NOT_PERSISTED';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',reviewer,'session_id',s2,'role','authenticated')::text,true);
 set local role authenticated;
 begin perform public.membership_recover_request(org,'key',false);raise exception 'OTHER_SUBMITTER_ALLOWED';exception when others then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
 begin perform public.membership_review_request(aid,1,'synthetic-evidence');raise exception 'MISSING_RECEIPT_ALLOWED';exception when others then if sqlerrm<>'RECEIPT_NOT_VERIFIED' then raise;end if;end;
 begin perform public.membership_record_verified_receipt(aid,1,'TEST-002','synthetic-evidence',4999);raise exception 'WRONG_AMOUNT_ALLOWED';exception when others then if sqlerrm<>'RECEIPT_NOT_VERIFIED' then raise;end if;end;
 perform public.membership_record_verified_receipt(aid,1,'TEST-002','synthetic-evidence',5000);
 if (public.membership_request_status(aid)->>'paidCents')::integer<>5000 or not (public.membership_request_status(aid)->>'receiptVerified')::boolean then raise exception 'RECEIPT_STATUS_WRONG';end if;
 cid:=public.membership_review_request(aid,1,'synthetic-identity-review');
 reset role;
 if not exists(select 1 from executive_cases where id=cid and status='ready_for_approval') then raise exception 'CASE_NOT_READY';end if;
 -- Simulated existing executive decision; no new approval bypass is introduced.
 update executive_cases set status='approved' where id=cid;
 -- Synthetic historical review and receipt timestamps precede the decision.
 update membership_workflow.applications set reviewed_at=(approval_date-1)::timestamp at time zone 'America/Puerto_Rico' where id=aid;
 update membership_workflow.verified_receipts set verified_at=(approval_date-1)::timestamp at time zone 'America/Puerto_Rico' where application_id=aid;
 insert into executive_decisions values(gen_random_uuid(),org,cid,'approve',executive,'approved',(approval_date::timestamp+interval '12 hours') at time zone 'America/Puerto_Rico');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',executive,'session_id',s3,'role','authenticated')::text,true);
 set local role authenticated;
 result:=public.membership_activate_approved(aid,2);
 reset role;
 if result is distinct from mid or not exists(select 1 from museum_members where id=mid and status='Activo' and amount_paid=50 and start_date=approval_date and expiration_date=(approval_date+interval '1 year')::date-1) or (select count(*) from membership_audit_logs where member_id=mid)<>4 then raise exception 'FLOW_FAILED';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',reviewer,'session_id',s2,'role','authenticated')::text,true);
 set local role authenticated;
 token1:=public.membership_issue_credential(org,aid);
 if token1 !~ '^IM1-[0-9a-f]{64}$' or (public.membership_validate_credential(org,token1)->>'valid')::boolean is distinct from true then raise exception 'CREDENTIAL_INVALID';end if;
 begin perform public.membership_validate_credential(other,token1);raise exception 'FOREIGN_CREDENTIAL_ALLOWED';exception when others then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
 token2:=public.membership_issue_credential(org,aid);
 if token1=token2 or (public.membership_validate_credential(org,token1)->>'valid')::boolean is distinct from false or (public.membership_validate_credential(org,token2)->>'valid')::boolean is distinct from true then raise exception 'ROTATION_FAILED';end if;
 if public.membership_revoke_credential(org,aid) is distinct from true or (public.membership_validate_credential(org,token2)->>'valid')::boolean is distinct from false then raise exception 'REVOCATION_FAILED';end if;
 reset role;
 if has_table_privilege('authenticated','membership_workflow.credentials','SELECT') or has_function_privilege('anon','public.membership_validate_credential(uuid,text)','EXECUTE') then raise exception 'CREDENTIAL_GRANT';end if;
 if (select count(*) from membership_workflow.credentials where application_id=aid)<>2 then raise exception 'CREDENTIAL_HISTORY_LOST';end if;
end $test$;
rollback;
