-- MEM-05 finite entitlements. Tenant-specific approved configuration, no default enrollment.
begin;
create table membership_workflow.benefit_policies(
 organization_id uuid not null references public.organizations(id) on delete restrict,
 plan_code text not null check(plan_code in ('amigo-musica','colaborador-cultural','socio-ejecutivo','socio-fundador','fundador-distinguido','fundador-patron')),
 version text not null check(length(btrim(version)) between 1 and 100),
 families integer not null check(families between 1 and 100),
 guests_per_visit integer not null check(guests_per_visit between 0 and 100),
 guided_tours integer not null check(guided_tours between 0 and 100),
 courtesy_passes integer not null check(courtesy_passes between 0 and 1000),
 courtesy_validity text check(courtesy_validity='membership_term'),
 approved_by uuid not null,
 approved_at timestamptz not null,
 primary key(organization_id,plan_code,version)
);
create table membership_workflow.benefit_policy_selection(
 organization_id uuid not null,plan_code text not null,version text not null,
 primary key(organization_id,plan_code),
 foreign key(organization_id,plan_code,version) references membership_workflow.benefit_policies(organization_id,plan_code,version) on delete restrict
);
alter table membership_workflow.applications add column benefit_policy_version text;
alter table membership_workflow.applications add foreign key(organization_id,plan_code,benefit_policy_version)
 references membership_workflow.benefit_policies(organization_id,plan_code,version) on delete restrict;
create table membership_workflow.benefit_redemptions(
 organization_id uuid not null,application_id uuid not null,request_id uuid not null,
 benefit text not null check(benefit in ('guided_tours','courtesy_passes')),
 quantity integer not null check(quantity between 1 and 1000),
 fulfillment_reference text not null check(length(btrim(fulfillment_reference)) between 3 and 200),
 redeemed_by uuid not null,redeemed_at timestamptz not null default clock_timestamp(),
 primary key(organization_id,request_id),
 unique(organization_id,benefit,fulfillment_reference),
 foreign key(organization_id,application_id) references membership_workflow.applications(organization_id,id) on delete restrict
);
alter table membership_workflow.benefit_policies enable row level security;
alter table membership_workflow.benefit_policy_selection enable row level security;
alter table membership_workflow.benefit_redemptions enable row level security;
revoke all on membership_workflow.benefit_policies,membership_workflow.benefit_policy_selection,membership_workflow.benefit_redemptions from public,anon,authenticated,service_role;
create function membership_workflow.immutable_benefit_record() returns trigger language plpgsql set search_path='' as $f$
begin raise exception 'BENEFIT_HISTORY_IMMUTABLE';end $f$;
create trigger immutable_policy before update or delete on membership_workflow.benefit_policies for each row execute function membership_workflow.immutable_benefit_record();
create trigger immutable_redemption before update or delete on membership_workflow.benefit_redemptions for each row execute function membership_workflow.immutable_benefit_record();
revoke all on function membership_workflow.immutable_benefit_record() from public,anon,authenticated,service_role;
-- Bind policy at intake; check reviewed groups from the exact submitted beneficiary payload.
create function membership_workflow.bind_benefit_policy() returns trigger language plpgsql security definer set search_path='' as $f$
declare p membership_workflow.benefit_policies%rowtype;
begin
 if new.plan_code not in ('amigo-musica','colaborador-cultural','socio-ejecutivo','socio-fundador','fundador-distinguido','fundador-patron') then return new;end if;
 select b.* into p from membership_workflow.benefit_policy_selection s join membership_workflow.benefit_policies b using(organization_id,plan_code,version)
 where s.organization_id=new.organization_id and s.plan_code=new.plan_code for share of s,b;
 if not found then raise exception 'BENEFIT_POLICY_NOT_APPROVED';end if;
 if jsonb_typeof(new.submitted_payload->'beneficiaries') is distinct from 'array' or exists(
 select 1 from jsonb_array_elements(new.submitted_payload->'beneficiaries') x
 group by (x->>'group')::integer
 having (x->>'group')::integer not between 1 and p.families or count(*) filter(where x->>'kind'='adult') not between 1 and 2 or count(*) filter(where x->>'kind'='minor')>3
 ) then raise exception 'INVALID_BENEFICIARIES';end if;
 new.benefit_policy_version:=p.version;return new;
end $f$;
create trigger bind_benefit_policy before insert on membership_workflow.applications for each row execute function membership_workflow.bind_benefit_policy();
revoke all on function membership_workflow.bind_benefit_policy() from public,anon,authenticated,service_role;
-- The immutable intake policy, not a current editable catalog or caller-provided quantity limit, governs benefits.
create function membership_api_private.benefit_balance(p_org uuid,p_app uuid)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare a membership_workflow.applications%rowtype; p membership_workflow.benefit_policies%rowtype; tours bigint; passes bigint;
begin
 perform membership_api_private.require_actor(p_org,'memberships.manage');
 select * into a from membership_workflow.applications where organization_id=p_org and id=p_app;
 if not found then raise exception 'FORBIDDEN';end if;
 select * into p from membership_workflow.benefit_policies where organization_id=p_org and plan_code=a.plan_code and version=a.benefit_policy_version;
 if not found or a.state<>'approved' then return jsonb_build_object('state','unavailable');end if;
 select coalesce(sum(quantity) filter(where benefit='guided_tours'),0),coalesce(sum(quantity) filter(where benefit='courtesy_passes'),0)
 into tours,passes from membership_workflow.benefit_redemptions where organization_id=p_org and application_id=p_app;
 return jsonb_build_object('state','configured','version',p.version,'eligibleNow',coalesce((clock_timestamp() at time zone 'America/Puerto_Rico')::date between a.effective_start and a.effective_end,false) and exists(select 1 from public.museum_members m where m.organization_id=p_org and m.id=a.member_id and m.status='Activo' and (clock_timestamp() at time zone 'America/Puerto_Rico')::date between m.start_date and m.expiration_date),'guidedTours',jsonb_build_object('allocated',p.guided_tours,'used',tours,'remaining',p.guided_tours-tours),
 'courtesyPasses',jsonb_build_object('allocated',p.courtesy_passes,'used',passes,'remaining',p.courtesy_passes-passes,'enabled',coalesce(p.courtesy_validity='membership_term',false)),
 'families',p.families,'guestsPerVisit',p.guests_per_visit);
end $f$;
create function membership_api_private.redeem_benefit(p_org uuid,p_app uuid,p_benefit text,p_quantity integer,p_request uuid,p_reference text,p_confirm boolean)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare u uuid; a membership_workflow.applications%rowtype; p membership_workflow.benefit_policies%rowtype; r membership_workflow.benefit_redemptions%rowtype; allowed integer; used bigint; d date:=(clock_timestamp() at time zone 'America/Puerto_Rico')::date;
begin
 u:=membership_api_private.require_actor(p_org,'memberships.manage');
 if p_confirm is distinct from true or p_request is null or p_benefit is null or p_benefit not in ('guided_tours','courtesy_passes') or p_quantity is null or p_quantity not between 1 and 1000 or p_reference is null or length(btrim(p_reference)) not between 3 and 200 then raise exception 'INVALID_REDEMPTION';end if;
 select * into a from membership_workflow.applications where organization_id=p_org and id=p_app for update;
 if not found then raise exception 'FORBIDDEN';end if;
 -- Exact retry returns original result even after expiry; it never consumes again.
 select * into r from membership_workflow.benefit_redemptions where organization_id=p_org and request_id=p_request;
 if found then
  if r.application_id<>p_app or r.benefit<>p_benefit or r.quantity<>p_quantity or r.fulfillment_reference<>btrim(p_reference) or r.redeemed_by<>u then raise exception 'REDEMPTION_CONFLICT' using errcode='PT409';end if;
  return jsonb_build_object('state','recorded','requestId',r.request_id);
 end if;
 if a.state<>'approved' or a.effective_start is null or a.effective_end is null or d not between a.effective_start and a.effective_end or not exists(select 1 from public.museum_members m where m.organization_id=p_org and m.id=a.member_id and m.status='Activo' and d between m.start_date and m.expiration_date) then raise exception 'BENEFIT_NOT_ELIGIBLE';end if;
 select * into p from membership_workflow.benefit_policies where organization_id=p_org and plan_code=a.plan_code and version=a.benefit_policy_version;
 if not found then raise exception 'BENEFIT_POLICY_NOT_APPROVED';end if;
 if p_benefit='courtesy_passes' and p.courtesy_validity is distinct from 'membership_term' then raise exception 'BENEFIT_VALIDITY_UNDEFINED';end if;
 allowed:=case p_benefit when 'guided_tours' then p.guided_tours else p.courtesy_passes end;
 select coalesce(sum(quantity),0) into used from membership_workflow.benefit_redemptions where organization_id=p_org and application_id=p_app and benefit=p_benefit;
 if p_quantity>allowed-used then raise exception 'BENEFIT_LIMIT_EXCEEDED' using errcode='PT409';end if;
 begin
 insert into membership_workflow.benefit_redemptions(organization_id,application_id,request_id,benefit,quantity,fulfillment_reference,redeemed_by) values(p_org,p_app,p_request,p_benefit,p_quantity,btrim(p_reference),u);
 exception when unique_violation then raise exception 'REDEMPTION_CONFLICT' using errcode='PT409';end;
 insert into public.membership_audit_logs(organization_id,member_id,action,result,details,performed_by)
 values(p_org,a.member_id,'membership.benefit.redeemed','success',jsonb_build_object('request_id',p_request,'benefit',p_benefit,'quantity',p_quantity),u);
 return jsonb_build_object('state','recorded','requestId',p_request);
end $f$;
revoke all on function membership_api_private.benefit_balance(uuid,uuid),membership_api_private.redeem_benefit(uuid,uuid,text,integer,uuid,text,boolean) from public,anon,authenticated,service_role;
grant execute on function membership_api_private.benefit_balance(uuid,uuid),membership_api_private.redeem_benefit(uuid,uuid,text,integer,uuid,text,boolean) to authenticated;
create function public.membership_benefit_balance(p_org uuid,p_app uuid) returns jsonb language sql security invoker set search_path='' as $f$ select membership_api_private.benefit_balance(p_org,p_app) $f$;
create function public.membership_redeem_benefit(p_org uuid,p_app uuid,p_benefit text,p_quantity integer,p_request uuid,p_reference text,p_confirm boolean) returns jsonb language sql security invoker set search_path='' as $f$ select membership_api_private.redeem_benefit(p_org,p_app,p_benefit,p_quantity,p_request,p_reference,p_confirm) $f$;
revoke all on function public.membership_benefit_balance(uuid,uuid),public.membership_redeem_benefit(uuid,uuid,text,integer,uuid,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.membership_benefit_balance(uuid,uuid),public.membership_redeem_benefit(uuid,uuid,text,integer,uuid,text,boolean) to authenticated;
commit;
