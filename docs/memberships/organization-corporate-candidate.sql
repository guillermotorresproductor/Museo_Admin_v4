-- MEM-06 candidate. Corporate allocations are benefits, not paid child memberships.
begin;
create table membership_workflow.corporate_policies(
 organization_id uuid not null references public.organizations(id) on delete restrict,
 plan_code text not null check(plan_code in ('patrocinador','corporativo','benefactor')),
 version text not null check(length(btrim(version)) between 1 and 100),
 family_slots integer not null check(family_slots between 1 and 100),
 courtesy_passes integer not null check(courtesy_passes between 0 and 1000),
 initial_term text not null check(initial_term='annual_from_approval'),
 family_term text not null check(family_term='parent_term'),
 courtesy_validity text check(courtesy_validity='parent_term'),
 approved_by uuid not null,approved_at timestamptz not null,
 primary key(organization_id,plan_code,version)
);
create table membership_workflow.corporate_policy_selection(
 organization_id uuid not null,plan_code text not null,version text not null,
 primary key(organization_id,plan_code),
 foreign key(organization_id,plan_code,version) references membership_workflow.corporate_policies(organization_id,plan_code,version) on delete restrict
);
alter table membership_workflow.applications add column corporate_policy_version text;
alter table membership_workflow.applications add foreign key(organization_id,plan_code,corporate_policy_version) references membership_workflow.corporate_policies(organization_id,plan_code,version) on delete restrict;
create table membership_workflow.corporate_fulfillments(
 organization_id uuid not null,application_id uuid not null,request_id uuid not null,
 kind text not null check(kind in ('family','courtesy_passes')),quantity integer not null check(quantity between 1 and 1000),
 reference text not null check(length(btrim(reference)) between 3 and 200),
 representative_name text check(length(btrim(representative_name)) between 1 and 160),
 granted_by uuid not null,granted_at timestamptz not null default clock_timestamp(),
 primary key(organization_id,request_id),unique(organization_id,kind,reference),
 foreign key(organization_id,application_id) references membership_workflow.applications(organization_id,id) on delete restrict,
 check((kind='family' and quantity=1 and representative_name is not null) or (kind='courtesy_passes' and representative_name is null))
);
alter table membership_workflow.corporate_policies enable row level security;
alter table membership_workflow.corporate_policy_selection enable row level security;
alter table membership_workflow.corporate_fulfillments enable row level security;
revoke all on membership_workflow.corporate_policies,membership_workflow.corporate_policy_selection,membership_workflow.corporate_fulfillments from public,anon,authenticated,service_role;
create trigger corporate_policy_immutable before update or delete on membership_workflow.corporate_policies for each row execute function membership_workflow.immutable_benefit_record();
create trigger corporate_fulfillment_immutable before update or delete on membership_workflow.corporate_fulfillments for each row execute function membership_workflow.immutable_benefit_record();
create function membership_workflow.bind_corporate_policy() returns trigger language plpgsql security definer set search_path='' as $f$
declare p membership_workflow.corporate_policies%rowtype;
begin
 if new.plan_code not in ('patrocinador','corporativo','benefactor') then return new;end if;
 select b.* into p from membership_workflow.corporate_policy_selection s join membership_workflow.corporate_policies b using(organization_id,plan_code,version)
 where s.organization_id=new.organization_id and s.plan_code=new.plan_code for share of s,b;
 if not found or p.approved_at>clock_timestamp() or not coalesce(public.user_has_organization_permission(p.approved_by,new.organization_id,'executive.case.decide'),false) then raise exception 'CORPORATE_POLICY_NOT_APPROVED';end if;
 new.corporate_policy_version:=p.version;return new;
end $f$;
create trigger bind_corporate_policy before insert on membership_workflow.applications for each row execute function membership_workflow.bind_corporate_policy();
revoke all on function membership_workflow.bind_corporate_policy() from public,anon,authenticated,service_role;
create function membership_workflow.assert_corporate_term(p_org uuid,p_app uuid,p_start date,p_end date) returns void language plpgsql security invoker set search_path='' as $f$
begin
 if p_start is null or p_end is distinct from (p_start+interval '1 year')::date-1 or not exists(select 1 from membership_workflow.applications a join membership_workflow.corporate_policies p on p.organization_id=a.organization_id and p.plan_code=a.plan_code and p.version=a.corporate_policy_version where a.organization_id=p_org and a.id=p_app and p.initial_term='annual_from_approval' and p.family_term='parent_term') then raise exception 'CORPORATE_POLICY_NOT_APPROVED';end if;
end $f$;
revoke all on function membership_workflow.assert_corporate_term(uuid,uuid,date,date) from public,anon,authenticated,service_role;
create function membership_api_private.corporate_balance(p_org uuid,p_app uuid) returns jsonb language plpgsql security definer set search_path='' as $f$
declare a membership_workflow.applications%rowtype;p membership_workflow.corporate_policies%rowtype;families bigint;passes bigint;today date:=(clock_timestamp() at time zone 'America/Puerto_Rico')::date;
begin
 perform membership_api_private.require_actor(p_org,'memberships.manage');
 select * into a from membership_workflow.applications where organization_id=p_org and id=p_app;
 if not found then raise exception 'FORBIDDEN';end if;
 select * into p from membership_workflow.corporate_policies where organization_id=p_org and plan_code=a.plan_code and version=a.corporate_policy_version;
 if not found or a.state<>'approved' then return jsonb_build_object('state','unavailable');end if;
 select coalesce(sum(quantity) filter(where kind='family'),0),coalesce(sum(quantity) filter(where kind='courtesy_passes'),0) into families,passes from membership_workflow.corporate_fulfillments where organization_id=p_org and application_id=p_app;
 return jsonb_build_object('state','configured','version',p.version,'eligibleNow',coalesce(today between a.effective_start and a.effective_end,false) and exists(select 1 from public.museum_members m where m.organization_id=p_org and m.id=a.member_id and m.status='Activo' and today between m.start_date and m.expiration_date),
 'familySlots',jsonb_build_object('allocated',p.family_slots,'used',families,'remaining',p.family_slots-families),
 'courtesyPasses',jsonb_build_object('allocated',p.courtesy_passes,'used',passes,'remaining',p.courtesy_passes-passes,'enabled',coalesce(p.courtesy_validity='parent_term',false)),
 'familyAssignments',coalesce((select jsonb_agg(jsonb_build_object('requestId',f.request_id,'representativeName',f.representative_name,'reference',f.reference) order by f.granted_at,f.request_id) from membership_workflow.corporate_fulfillments f where f.organization_id=p_org and f.application_id=p_app and f.kind='family'),'[]'::jsonb));
end $f$;
create function membership_api_private.corporate_fulfill(p_org uuid,p_app uuid,p_kind text,p_quantity integer,p_request uuid,p_reference text,p_name text,p_confirm boolean) returns jsonb language plpgsql security definer set search_path='' as $f$
declare u uuid;a membership_workflow.applications%rowtype;p membership_workflow.corporate_policies%rowtype;r membership_workflow.corporate_fulfillments%rowtype; n text:=nullif(btrim(p_name),'');used bigint;allowed integer;today date:=(clock_timestamp() at time zone 'America/Puerto_Rico')::date;
begin
 u:=membership_api_private.require_actor(p_org,'memberships.manage');
 if p_confirm is distinct from true or p_request is null or p_kind is null or p_kind not in ('family','courtesy_passes') or p_quantity is null or p_quantity not between 1 and 1000 or p_reference is null or length(btrim(p_reference)) not between 3 and 200 or (p_kind='family' and (p_quantity<>1 or n is null or length(n)>160)) or (p_kind='courtesy_passes' and n is not null) then raise exception 'INVALID_CORPORATE_FULFILLMENT';end if;
 select * into a from membership_workflow.applications where organization_id=p_org and id=p_app for update;
 if not found then raise exception 'FORBIDDEN';end if;
 select * into r from membership_workflow.corporate_fulfillments where organization_id=p_org and request_id=p_request;
 if found then
 if r.application_id<>p_app or r.kind<>p_kind or r.quantity<>p_quantity or r.reference<>btrim(p_reference) or r.representative_name is distinct from n or r.granted_by<>u then raise exception 'CORPORATE_CONFLICT' using errcode='PT409';end if;
 return jsonb_build_object('state','recorded','requestId',p_request);
 end if;
 if a.state<>'approved' or a.effective_start is null or a.effective_end is null or today not between a.effective_start and a.effective_end or not exists(select 1 from public.museum_members m where m.organization_id=p_org and m.id=a.member_id and m.status='Activo' and today between m.start_date and m.expiration_date) then raise exception 'CORPORATE_NOT_ELIGIBLE';end if;
 select * into p from membership_workflow.corporate_policies where organization_id=p_org and plan_code=a.plan_code and version=a.corporate_policy_version;
 if not found then raise exception 'CORPORATE_POLICY_NOT_APPROVED';end if;
 if p_kind='courtesy_passes' and p.courtesy_validity is distinct from 'parent_term' then raise exception 'BENEFIT_VALIDITY_UNDEFINED';end if;
 allowed:=case p_kind when 'family' then p.family_slots else p.courtesy_passes end;
 select coalesce(sum(quantity),0) into used from membership_workflow.corporate_fulfillments where organization_id=p_org and application_id=p_app and kind=p_kind;
 if p_quantity>allowed-used then raise exception 'CORPORATE_LIMIT_EXCEEDED' using errcode='PT409';end if;
 -- This reserves a family allocation, not an independent active member or admission credential.
 begin
 insert into membership_workflow.corporate_fulfillments(organization_id,application_id,request_id,kind,quantity,reference,representative_name,granted_by) values(p_org,p_app,p_request,p_kind,p_quantity,btrim(p_reference),n,u);
 exception when unique_violation then raise exception 'CORPORATE_CONFLICT' using errcode='PT409';end;
 insert into public.membership_audit_logs(organization_id,member_id,action,result,details,performed_by) values(p_org,a.member_id,'membership.corporate.fulfilled','success',jsonb_build_object('request_id',p_request,'kind',p_kind,'quantity',p_quantity),u);
 return jsonb_build_object('state','recorded','requestId',p_request);
end $f$;
revoke all on function membership_api_private.corporate_balance(uuid,uuid),membership_api_private.corporate_fulfill(uuid,uuid,text,integer,uuid,text,text,boolean) from public,anon,authenticated,service_role;
grant execute on function membership_api_private.corporate_balance(uuid,uuid),membership_api_private.corporate_fulfill(uuid,uuid,text,integer,uuid,text,text,boolean) to authenticated;
create function public.membership_corporate_balance(p_org uuid,p_app uuid) returns jsonb language sql security invoker set search_path='' as $f$ select membership_api_private.corporate_balance(p_org,p_app) $f$;
create function public.membership_corporate_fulfill(p_org uuid,p_app uuid,p_kind text,p_quantity integer,p_request uuid,p_reference text,p_name text,p_confirm boolean) returns jsonb language sql security invoker set search_path='' as $f$ select membership_api_private.corporate_fulfill(p_org,p_app,p_kind,p_quantity,p_request,p_reference,p_name,p_confirm) $f$;
revoke all on function public.membership_corporate_balance(uuid,uuid),public.membership_corporate_fulfill(uuid,uuid,text,integer,uuid,text,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.membership_corporate_balance(uuid,uuid),public.membership_corporate_fulfill(uuid,uuid,text,integer,uuid,text,text,boolean) to authenticated;
commit;
