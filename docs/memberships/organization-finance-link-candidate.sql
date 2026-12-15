-- Candidate CENTRAL only. Staging transport, no enrollment by default.
begin;
create table membership_workflow.finance_links(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 application_id uuid not null,
 receipt_revision integer not null,
 source_project text not null check(source_project='lonpdmxdvbxuagqxztig'),
 source_museum uuid not null,
 attestation_id uuid not null,
 movement_id uuid not null,
 receipt_number text not null,
 amount_cents bigint not null check(amount_cents>0),
 linked_by uuid not null,
 source_actor uuid not null,
 linked_at timestamptz not null default clock_timestamp(),
 foreign key(organization_id,application_id,receipt_revision) references membership_workflow.verified_receipts(organization_id,application_id,revision) on delete restrict,
 unique(organization_id,application_id),
 unique(source_project,source_museum,attestation_id),
 unique(source_project,source_museum,movement_id),
 unique(source_project,source_museum,receipt_number)
);
alter table membership_workflow.finance_links enable row level security;
revoke all on membership_workflow.finance_links from public,anon,authenticated,service_role;
create function membership_workflow.finance_link_immutable()
returns trigger language plpgsql set search_path='' as $f$
begin raise exception 'FINANCE_LINK_IMMUTABLE';end $f$;
create trigger finance_link_immutable before update or delete on membership_workflow.finance_links for each row execute function membership_workflow.finance_link_immutable();
revoke all on function membership_workflow.finance_link_immutable() from public,anon,authenticated,service_role;

-- Trust boundary: only the existing authenticated server bridge may call this RPC.
-- Do not expose proof arguments to a browser or enable the production project.
create function public.service_bridge_membership_finance_link(p_source text,p_museum uuid,p_user uuid,p_application uuid,p_proof jsonb)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare tenant uuid; actor uuid; a membership_workflow.applications%rowtype;
 r membership_workflow.verified_receipts%rowtype; l membership_workflow.finance_links%rowtype;
 aid uuid; mid uuid; result uuid; n integer;
begin
 if auth.jwt()->>'role' is distinct from 'service_role' or p_source is distinct from 'lonpdmxdvbxuagqxztig' then raise exception 'FORBIDDEN' using errcode='42501';end if;
 -- Resolve both links together and reject ambiguities. No email or default tenant.
 select count(*), (array_agg(o.organization_id))[1], (array_agg(i.instituva_user_id))[1] into n,tenant,actor
 from public.museo_organization_links o join public.museo_identity_links i on i.museo_project_ref=o.museo_project_ref and i.organization_id=o.organization_id
 where o.museo_project_ref=p_source and o.museum_id=p_museum and o.status='active' and i.museo_user_id=p_user and i.status='active';
 if n<>1 or not exists(select 1 from membership_workflow.enforced_organizations where organization_id=tenant)
 or not exists(select 1 from auth.users where id=actor and deleted_at is null and (banned_until is null or banned_until<=now()))
 or not coalesce(public.user_has_organization_permission(actor,tenant,'finance.read'),false)
 or not coalesce(public.user_has_organization_permission(actor,tenant,'finance.write'),false)
 or not coalesce(public.user_has_organization_permission(actor,tenant,'memberships.manage'),false)
 or not coalesce(public.user_credential_gate_open(actor,tenant),false) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into a from membership_workflow.applications where organization_id=tenant and id=p_application for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into r from membership_workflow.verified_receipts where organization_id=tenant and application_id=a.id
 and revision=case a.state when 'pending_review' then a.revision+1 when 'approved' then a.revision-1 else a.revision end;
 if not found or r.amount_cents<>a.expected_cents or r.currency<>'USD' then raise exception 'RECEIPT_NOT_VERIFIED';end if;
 if jsonb_typeof(p_proof) is distinct from 'object' or p_proof->>'state' is distinct from 'attested'
 or p_proof->>'museumId' is distinct from p_museum::text or p_proof->>'currency' is distinct from r.currency
 or p_proof->>'receiptNumber' is distinct from upper(btrim(r.receipt_number))
 or p_proof->>'evidenceReference' is distinct from r.source_reference
 or p_proof->'amountCents' is distinct from to_jsonb(r.amount_cents) then raise exception 'PROOF_MISMATCH';end if;
 begin aid:=(p_proof->>'attestationId')::uuid;mid:=(p_proof->>'movementId')::uuid;
 exception when invalid_text_representation then raise exception 'PROOF_MISMATCH';end;
 if aid is null or mid is null then raise exception 'PROOF_MISMATCH';end if;
 insert into membership_workflow.finance_links(organization_id,application_id,receipt_revision,source_project,source_museum,attestation_id,movement_id,receipt_number,amount_cents,linked_by,source_actor)
 values(tenant,a.id,r.revision,p_source,p_museum,aid,mid,upper(btrim(r.receipt_number)),r.amount_cents,actor,p_user)
 on conflict do nothing returning id into result;
 if result is null then
  select * into l from membership_workflow.finance_links where organization_id=tenant and application_id=a.id;
  if not found or l.receipt_revision<>r.revision or l.source_project<>p_source or l.source_museum<>p_museum or l.attestation_id<>aid or l.movement_id<>mid or l.receipt_number<>upper(btrim(r.receipt_number)) or l.amount_cents<>r.amount_cents then raise exception 'FINANCE_LINK_CONFLICT' using errcode='PT409';end if;
  result:=l.id;
 else
  insert into public.membership_audit_logs(organization_id,member_id,action,result,details,performed_by)
  values(tenant,a.member_id,'membership.finance.linked','success',jsonb_build_object('link_id',result,'application_id',a.id,'attestation_id',aid),actor);
 end if;
 -- A link is historical. The source ledger can change after the source read.
 return jsonb_build_object('linkId',result,'state','linked_requires_live_check');
end $f$;
revoke all on function public.service_bridge_membership_finance_link(text,uuid,uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.service_bridge_membership_finance_link(text,uuid,uuid,uuid,jsonb) to service_role;
-- Revalidate a historical link using fresh evidence from the source native caller.
-- Never write a cached "reconciled" flag or modify the ledger.
create function public.service_bridge_membership_finance_recheck(p_source text,p_museum uuid,p_user uuid,p_application uuid,p_proof jsonb)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare tenant uuid; actor uuid; n integer; l membership_workflow.finance_links%rowtype; r membership_workflow.verified_receipts%rowtype;
begin
 if auth.jwt()->>'role' is distinct from 'service_role' or p_source is distinct from 'lonpdmxdvbxuagqxztig' then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select count(*),(array_agg(o.organization_id))[1],(array_agg(i.instituva_user_id))[1] into n,tenant,actor
 from public.museo_organization_links o join public.museo_identity_links i on i.museo_project_ref=o.museo_project_ref and i.organization_id=o.organization_id
 where o.museo_project_ref=p_source and o.museum_id=p_museum and o.status='active' and i.museo_user_id=p_user and i.status='active';
 if n<>1 or not exists(select 1 from membership_workflow.enforced_organizations where organization_id=tenant)
 or not exists(select 1 from auth.users where id=actor and deleted_at is null and (banned_until is null or banned_until<=now()))
 or not coalesce(public.user_has_organization_permission(actor,tenant,'finance.read'),false)
 or not coalesce(public.user_has_organization_permission(actor,tenant,'finance.write'),false)
 or not coalesce(public.user_has_organization_permission(actor,tenant,'memberships.manage'),false)
 or not coalesce(public.user_credential_gate_open(actor,tenant),false) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into l from membership_workflow.finance_links where organization_id=tenant and application_id=p_application and source_project=p_source and source_museum=p_museum;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into r from membership_workflow.verified_receipts where organization_id=tenant and application_id=l.application_id and revision=l.receipt_revision;
 if not found or p_proof->>'state' is distinct from 'attested' or p_proof->>'museumId' is distinct from p_museum::text
 or p_proof->>'attestationId' is distinct from l.attestation_id::text or p_proof->>'movementId' is distinct from l.movement_id::text
 or p_proof->>'receiptNumber' is distinct from l.receipt_number or p_proof->>'evidenceReference' is distinct from r.source_reference
 or p_proof->>'currency' is distinct from r.currency or p_proof->'amountCents' is distinct from to_jsonb(l.amount_cents) then
 return jsonb_build_object('linkId',l.id,'state','requires_review');
 end if;
 return jsonb_build_object('linkId',l.id,'state','verified_at_check','checkedAt',clock_timestamp());
end $f$;
revoke all on function public.service_bridge_membership_finance_recheck(text,uuid,uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.service_bridge_membership_finance_recheck(text,uuid,uuid,uuid,jsonb) to service_role;
-- CENTRAL native UI reads only historical link presence; no source receipt identifiers exposed.
create function membership_api_private.finance_history(p_org uuid,p_app uuid)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare l membership_workflow.finance_links%rowtype;
begin
 perform membership_api_private.require_actor(p_org,'memberships.manage');
 if not exists(select 1 from membership_workflow.applications where organization_id=p_org and id=p_app) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select * into l from membership_workflow.finance_links where organization_id=p_org and application_id=p_app;
 if not found then return jsonb_build_object('state','not_linked');end if;
 return jsonb_build_object('state','linked_requires_live_check','linkedAt',l.linked_at);
end $f$;
revoke all on function membership_api_private.finance_history(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function membership_api_private.finance_history(uuid,uuid) to authenticated;
create function public.membership_finance_history(p_org uuid,p_app uuid) returns jsonb language sql security invoker set search_path='' as $f$ select membership_api_private.finance_history(p_org,p_app) $f$;
revoke all on function public.membership_finance_history(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.membership_finance_history(uuid,uuid) to authenticated;
commit;
