-- Narrow withdrawal-only interface; cannot grant consent, alter entitlement or financial records.
begin;
create function membership_workflow.reject_consent_mutation() returns trigger language plpgsql set search_path='' as $f$
begin raise exception 'CONSENT_HISTORY_IMMUTABLE';end $f$;
create trigger immutable_consent_history before update or delete on membership_workflow.consent_withdrawals for each row execute function membership_workflow.reject_consent_mutation();
revoke all on function membership_workflow.reject_consent_mutation() from public,anon,authenticated,service_role;
create function membership_api_private.consent_status(p_org uuid,p_app uuid) returns jsonb language plpgsql security definer set search_path='' as $f$
declare m public.museum_members%rowtype;
begin
 perform membership_api_private.require_actor(p_org,'memberships.manage');
 select mm.* into m from public.museum_members mm join membership_workflow.applications a on a.organization_id=mm.organization_id and a.member_id=mm.id where a.organization_id=p_org and a.id=p_app;
 if not found then raise exception 'FORBIDDEN';end if;
 return jsonb_build_object('email',m.email_consent,'sms',m.sms_consent,'analytics',m.analytics_consent);
end $f$;
create function membership_api_private.withdraw_consent(p_org uuid,p_app uuid,p_request uuid,p_channels text[],p_reference text,p_confirm boolean)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare u uuid;a membership_workflow.applications%rowtype;m public.museum_members%rowtype;
 old_projection jsonb;new_projection jsonb;chosen text[];ref text:=btrim(p_reference);
 changed timestamptz;existing membership_workflow.consent_withdrawals%rowtype;
begin
 u:=membership_api_private.require_actor(p_org,'memberships.manage');
 if p_request is null or p_confirm is distinct from true or ref is null or length(ref) not between 3 and 200 or p_channels is null or array_ndims(p_channels) is distinct from 1 or cardinality(p_channels) not between 1 and 3 or array_position(p_channels,null) is not null then raise exception 'INVALID_WITHDRAWAL';end if;
 select array_agg(distinct v order by v) into chosen from unnest(p_channels) v;
 if cardinality(chosen)<>cardinality(p_channels) or not chosen <@ array['email','sms','analytics'] then raise exception 'INVALID_WITHDRAWAL';end if;
 select * into a from membership_workflow.applications where organization_id=p_org and id=p_app for update;
 if not found then raise exception 'FORBIDDEN';end if;
 select * into m from public.museum_members where organization_id=p_org and id=a.member_id for update;
 if not found then raise exception 'FORBIDDEN';end if;
 select * into existing from membership_workflow.consent_withdrawals where request_id=p_request;
 if found then
  if existing.organization_id<>p_org or existing.application_id<>p_app or existing.actor<>u or existing.channels<>chosen or existing.reference<>ref then raise exception 'CONSENT_REQUEST_CONFLICT' using errcode='PT409';end if;
  return jsonb_build_object('email',m.email_consent,'sms',m.sms_consent,'analytics',m.analytics_consent);
 end if;
 old_projection:=membership_workflow.consent_projection(to_jsonb(m));
 if (not ('email'=any(chosen)) or not m.email_consent) and (not ('sms'=any(chosen)) or not m.sms_consent) and (not ('analytics'=any(chosen)) or not m.analytics_consent) then
  return jsonb_build_object('email',m.email_consent,'sms',m.sms_consent,'analytics',m.analytics_consent);
 end if;
 changed:=greatest(clock_timestamp(),coalesce(m.consent_updated_at,'-infinity'::timestamptz)+interval '1 microsecond');
 new_projection:=jsonb_build_object('email',m.email_consent and not ('email'=any(chosen)),'sms',m.sms_consent and not ('sms'=any(chosen)),'analytics',m.analytics_consent and not ('analytics'=any(chosen)),'changedAt',changed);
 insert into membership_workflow.consent_withdrawals values(p_request,p_org,p_app,u,chosen,ref,old_projection,new_projection,changed);
 update public.museum_members set email_consent=m.email_consent and not ('email'=any(chosen)),sms_consent=m.sms_consent and not ('sms'=any(chosen)),analytics_consent=m.analytics_consent and not ('analytics'=any(chosen)),consent_updated_at=changed where organization_id=p_org and id=m.id returning * into m;
 insert into public.membership_audit_logs(organization_id,member_id,action,result,details,performed_by) values(p_org,m.id,'membership.consent.withdrawn','success',jsonb_build_object('request_id',p_request,'channels',chosen),u);
 return jsonb_build_object('email',m.email_consent,'sms',m.sms_consent,'analytics',m.analytics_consent);
end $f$;
revoke all on function membership_api_private.consent_status(uuid,uuid),membership_api_private.withdraw_consent(uuid,uuid,uuid,text[],text,boolean) from public,anon,authenticated,service_role;
grant execute on function membership_api_private.consent_status(uuid,uuid),membership_api_private.withdraw_consent(uuid,uuid,uuid,text[],text,boolean) to authenticated;
create function public.membership_consent_status(p_org uuid,p_app uuid) returns jsonb language sql security invoker set search_path='' as $f$ select membership_api_private.consent_status(p_org,p_app) $f$;
create function public.membership_withdraw_consent(p_org uuid,p_app uuid,p_request uuid,p_channels text[],p_reference text,p_confirm boolean) returns jsonb language sql security invoker set search_path='' as $f$ select membership_api_private.withdraw_consent(p_org,p_app,p_request,p_channels,p_reference,p_confirm) $f$;
revoke all on function public.membership_consent_status(uuid,uuid),public.membership_withdraw_consent(uuid,uuid,uuid,text[],text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.membership_consent_status(uuid,uuid),public.membership_withdraw_consent(uuid,uuid,uuid,text[],text,boolean) to authenticated;
commit;
