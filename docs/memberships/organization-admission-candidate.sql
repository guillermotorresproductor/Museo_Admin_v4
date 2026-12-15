-- MEM-05 candidate: controlled admission using the existing attendance table.
begin;
create function membership_api_private.admit(p_org uuid,p_token text,p_request uuid,p_identity_confirmed boolean)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare u uuid; app_id uuid; a membership_workflow.applications%rowtype; m public.museum_members%rowtype;
 existing public.membership_attendance%rowtype; d date:=(clock_timestamp() at time zone 'America/Puerto_Rico')::date;
begin
 u:=membership_api_private.require_actor(p_org,'memberships.manage');
 if p_request is null or p_identity_confirmed is distinct from true then raise exception 'IDENTITY_CONFIRMATION_REQUIRED';end if;
 if p_token is null or p_token !~ '^IM1-[0-9a-f]{64}$' then return jsonb_build_object('state','invalid');end if;
 select c.application_id into app_id from membership_workflow.credentials c where c.organization_id=p_org and c.token_hash=sha256(convert_to(p_token,'UTF8'));
 if not found then return jsonb_build_object('state','invalid');end if;
 -- Same lock order as issuance and revocation; recheck credential after acquiring it.
 select * into a from membership_workflow.applications where organization_id=p_org and id=app_id for update;
 if not found or a.state<>'approved' or a.effective_start is null or a.effective_end is null or d not between a.effective_start and a.effective_end
 or not exists(select 1 from membership_workflow.credentials c where c.organization_id=p_org and c.application_id=a.id and c.token_hash=sha256(convert_to(p_token,'UTF8')) and c.revoked_at is null) then return jsonb_build_object('state','invalid');end if;
 select * into m from public.museum_members where organization_id=p_org and id=a.member_id for share;
 if not found or m.status<>'Activo' or m.start_date is null or m.expiration_date is null or d not between m.start_date and m.expiration_date then return jsonb_build_object('state','invalid');end if;
 -- First controlled pilot: one named adult only. Family, children and guests
 -- need beneficiary-specific authorization; never silently grant group access.
 if a.plan_code not in ('individual','cortesia-anual') or (select count(*) from membership_workflow.beneficiaries where organization_id=p_org and application_id=a.id)<>1
 or not exists(select 1 from membership_workflow.beneficiaries where organization_id=p_org and application_id=a.id and kind='adult') then
 return jsonb_build_object('state','requires_staff_review');end if;
 -- Admission entitlement is not conditional on analytics consent. If declined,
 -- do not create an attendance event or a separate tracking log.
 if m.analytics_consent is distinct from true then return jsonb_build_object('state','admitted','attendanceRecorded',false);end if;
 insert into public.membership_attendance(id,organization_id,member_id,event_name,event_category,attended_at,recorded_by)
 values(p_request,p_org,m.id,'Visita al Museo','admission',clock_timestamp(),u)
 on conflict(id) do nothing;
 if not found then
  select * into existing from public.membership_attendance where id=p_request and organization_id=p_org;
  if not found or existing.member_id is distinct from m.id or existing.recorded_by is distinct from u or existing.event_name<>'Visita al Museo' or existing.event_category is distinct from 'admission' then raise exception 'ADMISSION_CONFLICT' using errcode='PT409';end if;
 end if;
 return jsonb_build_object('state','admitted','attendanceRecorded',true);
end $f$;
revoke all on function membership_api_private.admit(uuid,text,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function membership_api_private.admit(uuid,text,uuid,boolean) to authenticated;
create function public.membership_admit_credential(p_org uuid,p_token text,p_request uuid,p_identity_confirmed boolean)
returns jsonb language sql security invoker set search_path='' as $f$ select membership_api_private.admit(p_org,p_token,p_request,p_identity_confirmed) $f$;
revoke all on function public.membership_admit_credential(uuid,text,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.membership_admit_credential(uuid,text,uuid,boolean) to authenticated;
commit;
