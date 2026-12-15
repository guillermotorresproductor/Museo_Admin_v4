-- Independent verification of a previously authorized signed agreement. No contract signing or payment.
begin;
create function membership_workflow.reject_mecenas_mutation() returns trigger language plpgsql set search_path='' as $f$
begin raise exception 'MECENAS_AGREEMENT_IMMUTABLE';end $f$;
create trigger immutable_mecenas_verification before update or delete on membership_workflow.mecenas_agreement_verifications for each row execute function membership_workflow.reject_mecenas_mutation();
revoke all on function membership_workflow.reject_mecenas_mutation() from public,anon,authenticated,service_role;
create function membership_api_private.mecenas_status(p_org uuid,p_app uuid) returns jsonb language plpgsql security definer set search_path='' as $f$
declare a membership_workflow.applications%rowtype;
begin
 perform membership_api_private.require_actor(p_org,'memberships.manage');
 select * into a from membership_workflow.applications where organization_id=p_org and id=p_app and plan_code='mecenas-musical';
 if not found then raise exception 'FORBIDDEN';end if;
 return jsonb_build_object('agreement',a.submitted_payload->'contact'->'mecenasAgreement','verified',membership_workflow.mecenas_agreement_ready(p_org,p_app,a.submitted_payload,a.expected_cents),'permanentRecognition',a.state='approved','verificationRecorded',exists(select 1 from membership_workflow.mecenas_agreement_verifications where organization_id=p_org and application_id=p_app));
end $f$;
create function membership_api_private.verify_mecenas(p_org uuid,p_app uuid,p_request uuid,p_reference text,p_confirm boolean) returns jsonb language plpgsql security definer set search_path='' as $f$
declare u uuid;a membership_workflow.applications%rowtype;v membership_workflow.mecenas_agreement_verifications%rowtype;ref text:=btrim(p_reference);
begin
 perform membership_api_private.require_actor(p_org,'memberships.manage');
 u:=membership_api_private.require_actor(p_org,'executive.case.decide');
 if p_request is null or p_confirm is distinct from true or ref is null or length(ref) not between 3 and 200 then raise exception 'INVALID_VERIFICATION';end if;
 select * into a from membership_workflow.applications where organization_id=p_org and id=p_app and plan_code='mecenas-musical' for update;
 if not found then raise exception 'FORBIDDEN';end if;
 select * into v from membership_workflow.mecenas_agreement_verifications where organization_id=p_org and application_id=p_app;
 if found then
  if v.request_id<>p_request or v.verified_by<>u or v.verification_reference<>ref then raise exception 'MECENAS_VERIFICATION_CONFLICT' using errcode='PT409';end if;
  return membership_api_private.mecenas_status(p_org,p_app);
 end if;
 if a.state<>'pending_review' or a.submitted_by=u or a.expected_cents<2500000 or jsonb_typeof(a.submitted_payload->'contact'->'mecenasAgreement') is distinct from 'object' then raise exception 'MECENAS_VERIFICATION_REQUIRED';end if;
 insert into membership_workflow.mecenas_agreement_verifications(organization_id,application_id,request_id,agreement,verification_reference,verified_by) values(p_org,p_app,p_request,a.submitted_payload->'contact'->'mecenasAgreement',ref,u);
 insert into public.membership_audit_logs(organization_id,member_id,action,result,details,performed_by) values(p_org,a.member_id,'membership.mecenas.agreement_verified','success',jsonb_build_object('application_id',p_app,'request_id',p_request),u);
 return membership_api_private.mecenas_status(p_org,p_app);
end $f$;
revoke all on function membership_api_private.mecenas_status(uuid,uuid),membership_api_private.verify_mecenas(uuid,uuid,uuid,text,boolean) from public,anon,authenticated,service_role;
grant execute on function membership_api_private.mecenas_status(uuid,uuid),membership_api_private.verify_mecenas(uuid,uuid,uuid,text,boolean) to authenticated;
create function public.membership_mecenas_status(p_org uuid,p_app uuid) returns jsonb language sql security invoker set search_path='' as $f$ select membership_api_private.mecenas_status(p_org,p_app) $f$;
create function public.membership_verify_mecenas(p_org uuid,p_app uuid,p_request uuid,p_reference text,p_confirm boolean) returns jsonb language sql security invoker set search_path='' as $f$ select membership_api_private.verify_mecenas(p_org,p_app,p_request,p_reference,p_confirm) $f$;
revoke all on function public.membership_mecenas_status(uuid,uuid),public.membership_verify_mecenas(uuid,uuid,uuid,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.membership_mecenas_status(uuid,uuid),public.membership_verify_mecenas(uuid,uuid,uuid,text,boolean) to authenticated;
commit;
