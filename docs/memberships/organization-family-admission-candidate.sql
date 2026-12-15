-- Named admission for family and special classifications; no premium guest entitlement.
begin;
create table membership_workflow.family_visits(
 request_id uuid primary key references public.membership_attendance(id) on delete restrict,
 organization_id uuid not null,application_id uuid not null,ordinals integer[] not null,
 recorded_by uuid not null,credential_hash bytea not null,
 foreign key(organization_id,application_id) references membership_workflow.applications(organization_id,id) on delete restrict
);
alter table membership_workflow.family_visits enable row level security;
revoke all on membership_workflow.family_visits from public,anon,authenticated,service_role;
-- Common read/lock for both roster and admission; the roster is visible only to authorized staff with the valid QR.
create function membership_workflow.family_context(p_org uuid,p_token text)
returns uuid language plpgsql security invoker set search_path='' as $f$
declare app uuid;a membership_workflow.applications%rowtype;m public.museum_members%rowtype;
 d date:=(clock_timestamp() at time zone 'America/Puerto_Rico')::date;
 adults integer;minors integer;actual jsonb;original jsonb;
begin
 if p_token is null or p_token !~ '^IM1-[0-9a-f]{64}$' then return null;end if;
 select application_id into app from membership_workflow.credentials where organization_id=p_org and token_hash=sha256(convert_to(p_token,'UTF8')) and revoked_at is null;
 if not found then return null;end if;
 select * into a from membership_workflow.applications where organization_id=p_org and id=app for update;
 if not found or a.state<>'approved' or a.plan_code not in ('familiar','pequenos-melomanos','comunidad-especial') or a.effective_start is null or a.effective_end is null or d not between a.effective_start and a.effective_end or not exists(select 1 from membership_workflow.credentials where organization_id=p_org and application_id=app and token_hash=sha256(convert_to(p_token,'UTF8')) and revoked_at is null) then return null;end if;
 select * into m from public.museum_members where organization_id=p_org and id=a.member_id for share;
 if not found or m.status<>'Activo' or m.plan_code is distinct from a.plan_code or m.start_date is null or m.expiration_date is null or d not between m.start_date and m.expiration_date then return null;end if;
 select count(*) filter(where kind='adult'),count(*) filter(where kind='minor'),jsonb_agg(jsonb_build_object('name',name,'kind',kind,'group',family_group) order by ordinal)
 into adults,minors,actual from membership_workflow.beneficiaries where organization_id=p_org and application_id=app;
 select jsonb_agg(jsonb_build_object('name',btrim(value->>'name'),'kind',value->>'kind','group',(value->>'group')::integer) order by ord)
 into original from jsonb_array_elements(a.submitted_payload->'beneficiaries') with ordinality b(value,ord);
 if actual is distinct from original or exists(select 1 from membership_workflow.beneficiaries where organization_id=p_org and application_id=app and family_group<>(case when a.plan_code='familiar' then 1 else 0 end)) then return null;end if;
 if a.plan_code='familiar' and (adults not between 1 and 2 or minors>3) then return null;end if;
 if a.plan_code='pequenos-melomanos' and (adults<>0 or minors not between 1 and 100) then return null;end if;
 if a.plan_code='comunidad-especial' and adults+minors<>1 then return null;end if;
 if a.plan_code in ('pequenos-melomanos','comunidad-especial') and a.special_eligibility_confirmed is not true then return null;end if;
 return app;
end $f$;
revoke all on function membership_workflow.family_context(uuid,text) from public,anon,authenticated,service_role;
create function membership_api_private.family_roster(p_org uuid,p_token text)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare app uuid;
begin
 perform membership_api_private.require_actor(p_org,'memberships.manage');
 app:=membership_workflow.family_context(p_org,p_token);
 if app is null then return jsonb_build_object('state','unavailable');end if;
 return jsonb_build_object('state','eligible','planCode',(select plan_code from membership_workflow.applications where organization_id=p_org and id=app),'beneficiaries',(select jsonb_agg(jsonb_build_object('ordinal',ordinal,'name',name,'kind',kind) order by ordinal) from membership_workflow.beneficiaries where organization_id=p_org and application_id=app));
end $f$;
create function membership_api_private.admit_family(p_org uuid,p_token text,p_request uuid,p_ordinals integer[],p_confirm boolean,p_minor_supervision boolean)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare u uuid;app uuid;chosen integer[];n integer;minor_count integer;member_id_value uuid;consent boolean;existing membership_workflow.family_visits%rowtype;th bytea;
begin
 u:=membership_api_private.require_actor(p_org,'memberships.manage');
 if p_request is null or p_confirm is distinct from true or p_ordinals is null or array_ndims(p_ordinals) is distinct from 1 or cardinality(p_ordinals) not between 1 and 100 or array_position(p_ordinals,null) is not null then raise exception 'INVALID_SELECTION';end if;
 select array_agg(distinct v order by v) into chosen from unnest(p_ordinals) v;
 if cardinality(chosen)<>cardinality(p_ordinals) then raise exception 'INVALID_SELECTION';end if;
 app:=membership_workflow.family_context(p_org,p_token);
 if app is null then return jsonb_build_object('state','invalid');end if;
 select count(*),count(*) filter(where kind='minor') into n,minor_count from membership_workflow.beneficiaries where organization_id=p_org and application_id=app and ordinal=any(chosen);
 if n<>cardinality(chosen) then raise exception 'INVALID_SELECTION';end if;
 -- Conservative pilot: explicitly confirm responsible adult supervision, not a new membership entitlement.
 if minor_count>0 and p_minor_supervision is distinct from true then raise exception 'MINOR_SUPERVISION_REQUIRED';end if;
 select m.id,m.analytics_consent into member_id_value,consent from membership_workflow.applications a join public.museum_members m on m.organization_id=a.organization_id and m.id=a.member_id where a.organization_id=p_org and a.id=app;
 th:=sha256(convert_to(p_token,'UTF8'));
 select * into existing from membership_workflow.family_visits where request_id=p_request;
 if found then
  if existing.organization_id<>p_org or existing.application_id<>app or existing.ordinals<>chosen or existing.recorded_by<>u or existing.credential_hash<>th then raise exception 'ADMISSION_CONFLICT' using errcode='PT409';end if;
  return jsonb_build_object('state','admitted','admittedCount',n,'attendanceRecorded',true);
 end if;
 if exists(select 1 from public.membership_attendance where id=p_request) then raise exception 'ADMISSION_CONFLICT' using errcode='PT409';end if;
 if consent is distinct from true then return jsonb_build_object('state','admitted','admittedCount',n,'attendanceRecorded',false);end if;
 insert into public.membership_attendance(id,organization_id,member_id,event_name,event_category,attended_at,recorded_by)
 values(p_request,p_org,member_id_value,'Visita de beneficiarios al Museo','admission',clock_timestamp(),u);
 insert into membership_workflow.family_visits values(p_request,p_org,app,chosen,u,th);
 return jsonb_build_object('state','admitted','admittedCount',n,'attendanceRecorded',true);
end $f$;
revoke all on function membership_api_private.family_roster(uuid,text),membership_api_private.admit_family(uuid,text,uuid,integer[],boolean,boolean) from public,anon,authenticated,service_role;
grant execute on function membership_api_private.family_roster(uuid,text),membership_api_private.admit_family(uuid,text,uuid,integer[],boolean,boolean) to authenticated;
create function public.membership_family_roster(p_org uuid,p_token text) returns jsonb language sql security invoker set search_path='' as $f$ select membership_api_private.family_roster(p_org,p_token) $f$;
create function public.membership_admit_family(p_org uuid,p_token text,p_request uuid,p_ordinals integer[],p_confirm boolean,p_minor_supervision boolean) returns jsonb language sql security invoker set search_path='' as $f$ select membership_api_private.admit_family(p_org,p_token,p_request,p_ordinals,p_confirm,p_minor_supervision) $f$;
revoke all on function public.membership_family_roster(uuid,text),public.membership_admit_family(uuid,text,uuid,integer[],boolean,boolean) from public,anon,authenticated,service_role;
grant execute on function public.membership_family_roster(uuid,text),public.membership_admit_family(uuid,text,uuid,integer[],boolean,boolean) to authenticated;
commit;
