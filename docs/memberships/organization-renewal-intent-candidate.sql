-- MEM-07 candidate: a review request is NOT a renewal or a payment.
begin;
create table membership_workflow.renewal_policies(
 organization_id uuid not null references public.organizations(id) on delete restrict,
 plan_code text not null check(plan_code in ('individual','familiar')),
 version text not null check(length(btrim(version)) between 1 and 100),
 lead_days integer not null check(lead_days between 1 and 366),
 approved_by uuid not null,approved_at timestamptz not null,
 primary key(organization_id,plan_code,version)
);
create table membership_workflow.renewal_policy_selection(
 organization_id uuid not null,plan_code text not null,version text not null,
 primary key(organization_id,plan_code),
 foreign key(organization_id,plan_code,version) references membership_workflow.renewal_policies(organization_id,plan_code,version) on delete restrict
);
create table membership_workflow.renewal_intents(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,application_id uuid not null,member_id uuid not null,
 previous_expiration_date date not null,plan_code text not null,policy_version text not null,
 expected_cents bigint not null check(expected_cents between 1 and 9007199254740991),
 plan_snapshot jsonb not null,member_snapshot jsonb not null,
 requested_by uuid not null,requested_at timestamptz not null default clock_timestamp(),
 unique(organization_id,application_id,previous_expiration_date),
 foreign key(organization_id,application_id) references membership_workflow.applications(organization_id,id) on delete restrict,
 foreign key(organization_id,member_id) references public.museum_members(organization_id,id) on delete restrict,
 foreign key(organization_id,plan_code,policy_version) references membership_workflow.renewal_policies(organization_id,plan_code,version) on delete restrict
);
alter table membership_workflow.renewal_policies enable row level security;
alter table membership_workflow.renewal_policy_selection enable row level security;
alter table membership_workflow.renewal_intents enable row level security;
revoke all on membership_workflow.renewal_policies,membership_workflow.renewal_policy_selection,membership_workflow.renewal_intents from public,anon,authenticated,service_role;
create trigger renewal_policy_immutable before update or delete on membership_workflow.renewal_policies for each row execute function membership_workflow.immutable_benefit_record();
create trigger renewal_intent_immutable before update or delete on membership_workflow.renewal_intents for each row execute function membership_workflow.immutable_benefit_record();
-- Private helper operates only after the caller has passed the live native actor gate.
create function membership_workflow.renewal_quote(p_org uuid,p_app uuid)
returns jsonb language plpgsql security invoker set search_path='' as $f$
declare a membership_workflow.applications%rowtype;m public.museum_members%rowtype;p public.membership_plans%rowtype;
 policy membership_workflow.renewal_policies%rowtype;i membership_workflow.renewal_intents%rowtype;
 today date:=(clock_timestamp() at time zone 'America/Puerto_Rico')::date;
begin
 select * into a from membership_workflow.applications where organization_id=p_org and id=p_app;
 if not found then raise exception 'FORBIDDEN';end if;
 select * into m from public.museum_members where organization_id=p_org and id=a.member_id;
 if not found then raise exception 'FORBIDDEN';end if;
 select * into i from membership_workflow.renewal_intents where organization_id=p_org and application_id=p_app and previous_expiration_date=a.effective_end;
 if found then return jsonb_build_object('state','requested','requestId',i.id,'previousExpirationDate',i.previous_expiration_date,'expectedCents',i.expected_cents,'policyVersion',i.policy_version);end if;
 if a.state<>'approved' or a.plan_code not in ('individual','familiar') or m.plan_code is distinct from a.plan_code
 or m.status not in ('Activo','Vencido') or a.effective_start is null or a.effective_end is null
 or m.start_date is distinct from a.effective_start or m.expiration_date is distinct from a.effective_end then
 return jsonb_build_object('state','blocked','reason','TERM_REVIEW_REQUIRED');end if;
 select b.* into policy from membership_workflow.renewal_policy_selection s join membership_workflow.renewal_policies b using(organization_id,plan_code,version)
 where s.organization_id=p_org and s.plan_code=a.plan_code for share of s,b;
 if not found or policy.approved_at>clock_timestamp() or not coalesce(public.user_has_organization_permission(policy.approved_by,p_org,'executive.case.decide'),false) then
 return jsonb_build_object('state','blocked','reason','RENEWAL_POLICY_NOT_APPROVED');end if;
 if a.effective_end>today+policy.lead_days then return jsonb_build_object('state','blocked','reason','OUTSIDE_REVIEW_WINDOW');end if;
 select * into p from public.membership_plans where organization_id=p_org and code=a.plan_code and is_active and billing_period='annual' for share;
 if not found or p.price is null or p.price<=0 or p.price*100<>trunc(p.price*100) or p.price*100>9007199254740991 then return jsonb_build_object('state','blocked','reason','PLAN_NOT_AVAILABLE');end if;
 return jsonb_build_object('state','eligible_for_review','previousExpirationDate',a.effective_end,'expectedCents',(p.price*100)::bigint,'policyVersion',policy.version);
end $f$;
revoke all on function membership_workflow.renewal_quote(uuid,uuid) from public,anon,authenticated,service_role;
create function membership_api_private.renewal_status(p_org uuid,p_app uuid)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare a membership_workflow.applications%rowtype; q jsonb;
begin
 perform membership_api_private.require_actor(p_org,'memberships.manage');
 select * into a from membership_workflow.applications where organization_id=p_org and id=p_app;
 if not found then raise exception 'FORBIDDEN';end if;
 q:=membership_workflow.renewal_quote(p_org,p_app);
 -- Existing completed history, with no receipt details or financial totals.
 return q||jsonb_build_object('history',coalesce((select jsonb_agg(to_jsonb(h) order by h."startDate" desc,h.id desc) from (
 select r.id,r.previous_expiration_date as "previousExpirationDate",r.new_start_date as "startDate",r.new_expiration_date as "expirationDate",r.plan_code as "planCode"
 from public.membership_renewals r where r.organization_id=p_org and r.member_id=a.member_id order by r.new_start_date desc,r.id desc limit 20) h),'[]'::jsonb));
end $f$;
create function membership_api_private.request_renewal(p_org uuid,p_app uuid,p_expiration date,p_version text,p_cents bigint,p_confirm boolean)
returns uuid language plpgsql security definer set search_path='' as $f$
declare u uuid;a membership_workflow.applications%rowtype;m public.museum_members%rowtype;p public.membership_plans%rowtype;q jsonb;i membership_workflow.renewal_intents%rowtype; rid uuid;
begin
 u:=membership_api_private.require_actor(p_org,'memberships.manage');
 if p_confirm is distinct from true or p_expiration is null or p_version is null or p_cents is null or p_cents<=0 then raise exception 'INVALID_RENEWAL_REQUEST';end if;
 select * into a from membership_workflow.applications where organization_id=p_org and id=p_app for update;
 if not found then raise exception 'FORBIDDEN';end if;
 select * into m from public.museum_members where organization_id=p_org and id=a.member_id for share;
 if not found then raise exception 'FORBIDDEN';end if;
 q:=membership_workflow.renewal_quote(p_org,p_app);
 if q->>'state'='requested' then
 select * into i from membership_workflow.renewal_intents where id=(q->>'requestId')::uuid and organization_id=p_org;
 if i.previous_expiration_date is distinct from p_expiration or i.policy_version is distinct from p_version or i.expected_cents is distinct from p_cents then raise exception 'RENEWAL_CONFLICT' using errcode='PT409';end if;
 return i.id;
 end if;
 if q->>'state' is distinct from 'eligible_for_review' or q->>'previousExpirationDate' is distinct from p_expiration::text or q->>'policyVersion' is distinct from p_version or q->'expectedCents' is distinct from to_jsonb(p_cents) then raise exception 'RENEWAL_QUOTE_CHANGED' using errcode='PT409';end if;
 select * into p from public.membership_plans where organization_id=p_org and code=a.plan_code and is_active and billing_period='annual' for share;
 if not found or p.price*100 is distinct from p_cents::numeric then raise exception 'RENEWAL_QUOTE_CHANGED' using errcode='PT409';end if;
 insert into membership_workflow.renewal_intents(organization_id,application_id,member_id,previous_expiration_date,plan_code,policy_version,expected_cents,plan_snapshot,member_snapshot,requested_by)
 values(p_org,p_app,m.id,p_expiration,a.plan_code,p_version,p_cents,to_jsonb(p),to_jsonb(m),u) returning id into rid;
 insert into public.membership_audit_logs(organization_id,member_id,action,result,details,performed_by) values(p_org,m.id,'membership.renewal.requested','success',jsonb_build_object('application_id',p_app,'request_id',rid),u);
 return rid;
end $f$;
revoke all on function membership_api_private.renewal_status(uuid,uuid),membership_api_private.request_renewal(uuid,uuid,date,text,bigint,boolean) from public,anon,authenticated,service_role;
grant execute on function membership_api_private.renewal_status(uuid,uuid),membership_api_private.request_renewal(uuid,uuid,date,text,bigint,boolean) to authenticated;
create function public.membership_renewal_status(p_org uuid,p_app uuid) returns jsonb language sql security invoker set search_path='' as $f$ select membership_api_private.renewal_status(p_org,p_app) $f$;
create function public.membership_request_renewal(p_org uuid,p_app uuid,p_expiration date,p_version text,p_cents bigint,p_confirm boolean) returns uuid language sql security invoker set search_path='' as $f$ select membership_api_private.request_renewal(p_org,p_app,p_expiration,p_version,p_cents,p_confirm) $f$;
revoke all on function public.membership_renewal_status(uuid,uuid),public.membership_request_renewal(uuid,uuid,date,text,bigint,boolean) from public,anon,authenticated,service_role;
grant execute on function public.membership_renewal_status(uuid,uuid),public.membership_request_renewal(uuid,uuid,date,text,bigint,boolean) to authenticated;
commit;
