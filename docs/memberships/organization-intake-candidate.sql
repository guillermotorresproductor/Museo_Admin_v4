-- Candidate only, organization_id architecture; no migration or live enrollment.
begin;
alter table membership_workflow.applications add column submitted_payload jsonb,
 add column submitted_member jsonb, add column plan_snapshot jsonb,
 add column review_reference text,
 add column special_eligibility_confirmed boolean not null default false;
create unique index mecenas_agreement_no_reuse on membership_workflow.applications(organization_id,upper(btrim(submitted_payload->'contact'->'mecenasAgreement'->>'agreementReference'))) where plan_code='mecenas-musical';
-- A closed request key is a durable fence against delayed HTTP retries.
create table membership_workflow.closed_request_keys(
 organization_id uuid not null references public.organizations(id) on delete restrict,
 request_key text not null check(length(btrim(request_key)) between 1 and 100),
 closed_by uuid not null,
 closed_at timestamptz not null default clock_timestamp(),
 primary key(organization_id,request_key)
);
alter table membership_workflow.closed_request_keys enable row level security;
revoke all on membership_workflow.closed_request_keys from public,anon,authenticated,service_role;

-- Private helper: identity and permission from the current verified JWT; locks live session.
create function membership_api_private.require_actor(p_org uuid,p_permission text)
returns uuid language plpgsql security invoker set search_path='' as $actor$
declare u uuid:=auth.uid(); s uuid;
begin
 if u is null or auth.jwt()->>'role' is distinct from 'authenticated' then raise exception 'FORBIDDEN';end if;
 begin s:=nullif(auth.jwt()->>'session_id','')::uuid;exception when invalid_text_representation then raise exception 'FORBIDDEN';end;
 perform 1 from auth.sessions where id=s and user_id=u and (not_after is null or not_after>clock_timestamp()) for share;
 if not found or not exists(select 1 from membership_workflow.enforced_organizations where organization_id=p_org)
 or not coalesce(public.user_has_organization_permission(u,p_org,p_permission),false)
 or not coalesce(public.user_credential_gate_open(u,p_org),false) then raise exception 'FORBIDDEN';end if;
 return u;
end $actor$;
revoke all on function membership_api_private.require_actor(uuid,text) from public,anon,authenticated,service_role;

-- Explicit organization selection is checked against live permissions, not trusted as identity.
-- Initial SQL pilot: individual, family, children and courtesy only.
create function membership_api_private.submit(p_org uuid,p_key text,p_version text,p_code text,p_first text,p_last text,p_email text,p_beneficiaries jsonb,p_contact jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path='' as $submit$
declare
 u uuid; a membership_workflow.applications%rowtype; m public.museum_members%rowtype;
 p public.membership_plans%rowtype; b jsonb; payload jsonb; n integer; adults integer:=0; minors integer:=0;
 cents bigint; d date:=(clock_timestamp() at time zone 'America/Puerto_Rico')::date;
 mid uuid:=gen_random_uuid(); aid uuid; i integer:=0;
 contact_name text; phone_number text; organization_name_value text; consents jsonb; normalized_contact jsonb; agreement jsonb; agreement_cents bigint;
begin
 u:=membership_api_private.require_actor(p_org,'memberships.manage');
 if p_code is null or p_code not in ('individual','familiar','pequenos-melomanos','comunidad-especial','cortesia-anual','amigo-musica','colaborador-cultural','socio-ejecutivo','socio-fundador','fundador-distinguido','fundador-patron','patrocinador','corporativo','benefactor','mecenas-musical') then raise exception 'PLAN_NOT_ENABLED';end if;
 if p_key is null or length(btrim(p_key)) not between 1 and 100 or p_version is null or length(btrim(p_version)) not between 1 and 100
 or p_first is null or length(btrim(p_first)) not between 1 and 160 or p_last is null or length(btrim(p_last)) not between 1 and 160
 or p_email is null or length(p_email)>254 or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
 or jsonb_typeof(p_beneficiaries) is distinct from 'array' then raise exception 'INVALID_REQUEST';end if;
 n:=jsonb_array_length(p_beneficiaries);
 if n not between 1 and 100 then raise exception 'INVALID_BENEFICIARIES';end if;
 for b in select value from jsonb_array_elements(p_beneficiaries) loop
  if jsonb_typeof(b) is distinct from 'object' or not (b ?& array['name','kind','group'])
  or (b-array['name','kind','group'])<>'{}'::jsonb or jsonb_typeof(b->'name') is distinct from 'string'
  or length(btrim(b->>'name')) not between 1 and 160 or coalesce(b->>'kind','') not in ('adult','minor')
  or jsonb_typeof(b->'group') is distinct from 'number'
  or (p_code in ('amigo-musica','colaborador-cultural','socio-ejecutivo','socio-fundador','fundador-distinguido','fundador-patron') and (b->>'group') !~ '^[1-9][0-9]?$')
  or (p_code not in ('amigo-musica','colaborador-cultural','socio-ejecutivo','socio-fundador','fundador-distinguido','fundador-patron') and b->>'group' is distinct from (case when p_code='familiar' then '1' else '0' end)) then raise exception 'INVALID_BENEFICIARIES';end if;
  if b->>'kind'='adult' then adults:=adults+1;else minors:=minors+1;end if;
 end loop;
 if (p_code='familiar' and (adults not between 1 and 2 or minors>3))
 or (p_code='pequenos-melomanos' and adults<>0)
 or (p_code='individual' and (adults<>1 or minors<>0))
 or (p_code='comunidad-especial' and n<>1)
 or (p_code in ('patrocinador','corporativo','benefactor','mecenas-musical') and (n<>1 or adults<>1))
 or (p_code='cortesia-anual' and n<>1) then raise exception 'INVALID_BENEFICIARIES';end if;
 if jsonb_typeof(p_contact) is distinct from 'object' or (p_contact-array['contactName','phone','consents','organizationName','mecenasAgreement'])<>'{}'::jsonb then raise exception 'INVALID_CONTACT';end if;
 if p_contact ? 'contactName' and jsonb_typeof(p_contact->'contactName') is distinct from 'string' then raise exception 'INVALID_CONTACT';end if;
 contact_name:=coalesce(nullif(btrim(p_contact->>'contactName'),''),btrim(p_first)||' '||btrim(p_last));
 if length(contact_name)>160 or (minors>0 and nullif(btrim(p_contact->>'contactName'),'') is null) then raise exception 'CONTACT_REQUIRED';end if;
 if p_contact ? 'phone' and jsonb_typeof(p_contact->'phone') not in ('string','null') then raise exception 'INVALID_CONTACT';end if;
 if p_contact ? 'organizationName' and jsonb_typeof(p_contact->'organizationName') is distinct from 'string' then raise exception 'INVALID_CONTACT';end if;
 organization_name_value:=nullif(btrim(p_contact->>'organizationName'),'');
 if p_code in ('patrocinador','corporativo','benefactor') then if organization_name_value is null or length(organization_name_value)>200 then raise exception 'ORGANIZATION_NAME_REQUIRED';end if;
 elsif p_code='mecenas-musical' then if length(organization_name_value)>200 then raise exception 'INVALID_CONTACT';end if;
 elsif organization_name_value is not null then raise exception 'INVALID_CONTACT';end if;
 phone_number:=nullif(btrim(p_contact->>'phone'),'');
 if length(phone_number)>40 then raise exception 'INVALID_CONTACT';end if;
 consents:=coalesce(p_contact->'consents','{}'::jsonb);
 if jsonb_typeof(consents) is distinct from 'object' or (consents-array['email','sms','analytics'])<>'{}'::jsonb or exists(select 1 from jsonb_each(consents) where jsonb_typeof(value)<>'boolean') then raise exception 'INVALID_CONSENT';end if;
 consents:=jsonb_build_object('email',coalesce((consents->>'email')::boolean,false),'sms',coalesce((consents->>'sms')::boolean,false),'analytics',coalesce((consents->>'analytics')::boolean,false));
 normalized_contact:=jsonb_build_object('contactName',contact_name,'phone',phone_number,'consents',consents,'organizationName',organization_name_value);
 if p_code='mecenas-musical' then
  agreement:=p_contact->'mecenasAgreement';
  if jsonb_typeof(agreement) is distinct from 'object' or not(agreement ?& array['agreementReference','benefitsReference','amountCents']) or (agreement-array['agreementReference','benefitsReference','amountCents'])<>'{}'::jsonb
  or jsonb_typeof(agreement->'agreementReference') is distinct from 'string' or length(btrim(agreement->>'agreementReference')) not between 3 and 200
  or jsonb_typeof(agreement->'benefitsReference') is distinct from 'string' or length(btrim(agreement->>'benefitsReference')) not between 3 and 200
  or jsonb_typeof(agreement->'amountCents') is distinct from 'number' or (agreement->>'amountCents') !~ '^[0-9]{1,15}$' then raise exception 'INVALID_MECENAS_AGREEMENT';end if;
  agreement_cents:=(agreement->>'amountCents')::bigint;
  if agreement_cents<2500000 then raise exception 'INVALID_MECENAS_AGREEMENT';end if;
  normalized_contact:=normalized_contact||jsonb_build_object('mecenasAgreement',jsonb_build_object('agreementReference',upper(btrim(agreement->>'agreementReference')),'benefitsReference',btrim(agreement->>'benefitsReference'),'amountCents',agreement_cents));
 elsif p_contact ? 'mecenasAgreement' then raise exception 'INVALID_MECENAS_AGREEMENT';end if;
 payload:=jsonb_build_object('version',p_version,'code',p_code,'first',btrim(p_first),'last',btrim(p_last),'email',lower(btrim(p_email)),'beneficiaries',p_beneficiaries,'contact',normalized_contact);
 -- Serialize identical request keys; no unbounded retries or duplicate pending member.
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||btrim(p_key),0));
 if exists(select 1 from membership_workflow.closed_request_keys k where k.organization_id=p_org and k.request_key=btrim(p_key)) then raise exception 'REQUEST_CLOSED';end if;
 select * into a from membership_workflow.applications where organization_id=p_org and request_key=btrim(p_key);
 if found then
  if a.submitted_by is distinct from u or a.submitted_payload is distinct from payload then raise exception 'REQUEST_KEY_CONFLICT';end if;
  return a.id;
 end if;
 select * into p from public.membership_plans where organization_id=p_org and code=p_code and is_active and billing_period=case when p_code in ('socio-fundador','fundador-distinguido','fundador-patron') then 'one_time' when p_code='mecenas-musical' then 'annual_from' else 'annual' end for share;
 if not found then raise exception 'PLAN_NOT_AVAILABLE';end if;
 if p.price is null or p.price<0 or (p_code='pequenos-melomanos' and (p.sibling_price is null or p.sibling_price<0)) then raise exception 'INVALID_PRICE';end if;
 cents:=(p.price*100)::bigint;
 if p_code='mecenas-musical' then if p.price*100<>trunc(p.price*100) or agreement_cents<greatest(cents,2500000) then raise exception 'INVALID_MECENAS_AGREEMENT';end if;cents:=agreement_cents;end if;
 if p_code='pequenos-melomanos' then cents:=cents+(n-1)*(p.sibling_price*100)::bigint;end if;
 if (p_code='cortesia-anual' and cents<>0) or (p_code<>'cortesia-anual' and cents<=0) then raise exception 'INVALID_PRICE';end if;
 -- Catalog version is an intake correlation label; authoritative pricing is the stored canonical plan snapshot.
 -- Do not mark unpaid requests as revenue.
 insert into public.museum_members(id,organization_id,member_number,first_name,last_name,email,phone,organization_name,plan_code,status,start_date,expiration_date,amount_paid,email_consent,sms_consent,analytics_consent,consent_updated_at,created_by,updated_by)
 values(mid,p_org,'PENDING-'||mid::text,btrim(p_first),btrim(p_last),lower(btrim(p_email)),phone_number,organization_name_value,p_code,'Pendiente',d,(d+interval '1 year')::date-1,0,(consents->>'email')::boolean,(consents->>'sms')::boolean,(consents->>'analytics')::boolean,clock_timestamp(),u,u) returning * into m;
 insert into membership_workflow.applications(organization_id,member_id,request_key,catalog_version,plan_code,expected_cents,currency,submitted_by,submitted_payload,submitted_member,plan_snapshot)
 values(p_org,mid,btrim(p_key),p_version,p_code,cents,'USD',u,payload,to_jsonb(m),to_jsonb(p)) returning id into aid;
 for b in select value from jsonb_array_elements(p_beneficiaries) loop
  i:=i+1;
  insert into membership_workflow.beneficiaries values(p_org,aid,i,btrim(b->>'name'),b->>'kind',(b->>'group')::integer);
 end loop;
 insert into public.membership_audit_logs(organization_id,member_id,action,result,details,performed_by)
 values(p_org,mid,'membership.workflow.submitted','success',jsonb_build_object('application_id',aid),u);
 return aid;
end $submit$;

-- Human authorized receipt verification, NOT automatic verification with municipal systems.
-- No accounting movement created. Source reference must identify the independent official evidence.
create function membership_api_private.record_receipt(p_app uuid,p_revision integer,p_number text,p_source text,p_cents bigint)
returns void language plpgsql security definer set search_path='' as $receipt$
declare a membership_workflow.applications%rowtype; m public.museum_members%rowtype; u uuid; existing membership_workflow.verified_receipts%rowtype;
begin
 select * into a from membership_workflow.applications where id=p_app for update;
 if not found then raise exception 'FORBIDDEN';end if;
 u:=membership_api_private.require_actor(a.organization_id,'memberships.receipt.register');
 if p_revision is null or p_revision<1 then raise exception 'REVISION_CONFLICT';end if;
 if a.plan_code='mecenas-musical' and not membership_workflow.mecenas_agreement_ready(a.organization_id,a.id,a.submitted_payload,a.expected_cents) then raise exception 'MECENAS_AGREEMENT_REQUIRED';end if;
 if a.plan_code='cortesia-anual' or p_cents is distinct from a.expected_cents or p_cents<=0
 or p_number is null or length(btrim(p_number)) not between 1 and 100 or p_source is null or length(btrim(p_source)) not between 1 and 200 then raise exception 'RECEIPT_NOT_VERIFIED';end if;
 -- A response lost after commit may be retried with the original revision and evidence.
 select * into existing from membership_workflow.verified_receipts where organization_id=a.organization_id and application_id=a.id and revision=p_revision+1;
 if found then
  if existing.receipt_number is distinct from upper(btrim(p_number)) or existing.source_reference is distinct from btrim(p_source) or existing.amount_cents is distinct from p_cents or existing.verified_by is distinct from u then raise exception 'RECEIPT_REPLAY_CONFLICT' using errcode='PT409';end if;
  return;
 end if;
 if a.revision is distinct from p_revision or a.state<>'pending_review' then raise exception 'REVISION_CONFLICT';end if;
 select * into m from public.museum_members where id=a.member_id and organization_id=a.organization_id for update;
 if not found or not membership_workflow.member_snapshot_matches(a.organization_id,a.id,a.submitted_member,to_jsonb(m)) then raise exception 'MEMBER_CHANGED';end if;
 if exists(select 1 from public.museum_members where organization_id=a.organization_id and id<>m.id and upper(btrim(municipal_receipt_number))=upper(btrim(p_number))) then raise exception 'DUPLICATE_RECEIPT';end if;
 insert into membership_workflow.verified_receipts(organization_id,application_id,revision,receipt_number,source_reference,amount_cents,currency,verified_by)
 values(a.organization_id,a.id,a.revision+1,upper(btrim(p_number)),btrim(p_source),p_cents,a.currency,u);
 update public.museum_members set municipal_receipt_number=upper(btrim(p_number)),amount_paid=p_cents::numeric/100,updated_by=u
 where id=m.id and organization_id=a.organization_id returning * into m;
 update membership_workflow.applications set submitted_member=to_jsonb(m) where id=a.id;
 insert into public.membership_audit_logs(organization_id,member_id,action,result,details,performed_by)
 values(a.organization_id,m.id,'membership.workflow.receipt_verified','success',jsonb_build_object('application_id',a.id),u);
end $receipt$;

-- The authorized reviewer attests to inspecting identity/eligibility/tutor evidence.
-- Reuse the canonical executive case functions; do not synthesize a decision.
create function membership_api_private.review(p_app uuid,p_revision integer,p_reference text,p_eligibility_confirmed boolean default false)
returns uuid language plpgsql security definer set search_path='' as $review$
declare a membership_workflow.applications%rowtype; m public.museum_members%rowtype; u uuid; cid uuid;
begin
 select * into a from membership_workflow.applications where id=p_app for update;
 if not found then raise exception 'FORBIDDEN';end if;
 u:=membership_api_private.require_actor(a.organization_id,'memberships.manage');
 perform membership_api_private.require_actor(a.organization_id,'executive.case.submit');
 perform membership_api_private.require_actor(a.organization_id,'executive.case.review');
 if p_reference is null or length(btrim(p_reference)) not between 3 and 200 then raise exception 'EVIDENCE_REQUIRED';end if;
 if a.plan_code in ('pequenos-melomanos','comunidad-especial') and p_eligibility_confirmed is distinct from true then raise exception 'SPECIAL_ELIGIBILITY_REQUIRED';end if;
 if a.plan_code='mecenas-musical' and not membership_workflow.mecenas_agreement_ready(a.organization_id,a.id,a.submitted_payload,a.expected_cents) then raise exception 'MECENAS_AGREEMENT_REQUIRED';end if;
 -- Historical retry only, not another approval or another case.
 if a.state='pending_approval' and exists(select 1 from public.executive_cases c where c.organization_id=a.organization_id and c.id=a.executive_case_id and c.status in ('returned','rejected','cancelled')) then raise exception 'DECISION_REVIEW_REQUIRED';end if;
 if a.state in ('pending_approval','approved') and a.revision=(case a.state when 'approved' then p_revision+2 else p_revision+1 end) then
  if a.reviewed_by is distinct from u or a.review_reference is distinct from btrim(p_reference) or not exists(select 1 from public.executive_cases c where c.organization_id=a.organization_id and c.id=a.executive_case_id and c.source_resource_type='museum_member' and c.source_resource_id=a.member_id) then raise exception 'REVIEW_REPLAY_CONFLICT' using errcode='PT409';end if;
  return a.executive_case_id;
 end if;
 if a.revision is distinct from p_revision or a.state<>'pending_review' then raise exception 'REVISION_CONFLICT';end if;
 select * into m from public.museum_members where id=a.member_id and organization_id=a.organization_id for update;
 if not found or not membership_workflow.member_snapshot_matches(a.organization_id,a.id,a.submitted_member,to_jsonb(m)) or m.status<>'Pendiente' or m.executive_case_id is not null then raise exception 'MEMBER_CHANGED';end if;
 if a.plan_code<>'cortesia-anual' and not exists(select 1 from membership_workflow.verified_receipts r where r.organization_id=a.organization_id and r.application_id=a.id and r.revision=a.revision+1 and r.amount_cents=a.expected_cents and r.receipt_number=m.municipal_receipt_number) then raise exception 'RECEIPT_NOT_VERIFIED';end if;
 if not exists(select 1 from public.membership_plans p where p.organization_id=a.organization_id and p.code=a.plan_code and p.is_active and to_jsonb(p)=a.plan_snapshot) then raise exception 'PLAN_CHANGED';end if;
 cid:=public.create_executive_case(a.organization_id,'membership','museum_member',m.id,'Solicitud de membresía',case when a.plan_code='mecenas-musical' then 'Mecenas: acuerdo '||(a.submitted_payload->'contact'->'mecenasAgreement'->>'agreementReference')||'; importe anual USD '||(a.expected_cents::numeric/100)::text||'; beneficios: '||(a.submitted_payload->'contact'->'mecenasAgreement'->>'benefitsReference') else null end,'normal',null);
 update public.museum_members set executive_case_id=cid,updated_by=u where id=m.id and organization_id=a.organization_id returning * into m;
 if public.submit_executive_case(cid) is distinct from true then raise exception 'EXECUTIVE_CASE_NOT_READY';end if;
 if public.mark_executive_case_ready(cid) is distinct from true then raise exception 'EXECUTIVE_CASE_NOT_READY';end if;
 update membership_workflow.applications set state='pending_approval',revision=revision+1,reviewed_by=u,reviewed_at=clock_timestamp(),reviewed_member=to_jsonb(m),executive_case_id=cid,review_reference=btrim(p_reference),special_eligibility_confirmed=(a.plan_code in ('pequenos-melomanos','comunidad-especial') and p_eligibility_confirmed is true) where id=a.id;
 insert into public.membership_audit_logs(organization_id,member_id,action,result,details,performed_by)
 values(a.organization_id,m.id,'membership.workflow.reviewed','success',jsonb_build_object('application_id',a.id,'case_id',cid),u);
 return cid;
end $review$;

revoke all on function membership_api_private.submit(uuid,text,text,text,text,text,text,jsonb,jsonb),membership_api_private.record_receipt(uuid,integer,text,text,bigint),membership_api_private.review(uuid,integer,text,boolean) from public,anon,authenticated,service_role;
grant execute on function membership_api_private.submit(uuid,text,text,text,text,text,text,jsonb,jsonb),membership_api_private.record_receipt(uuid,integer,text,text,bigint),membership_api_private.review(uuid,integer,text,boolean) to authenticated;
create function public.membership_submit_request(p_org uuid,p_key text,p_version text,p_code text,p_first text,p_last text,p_email text,p_beneficiaries jsonb,p_contact jsonb default '{}'::jsonb)
returns uuid language sql security invoker set search_path='' as $q$ select membership_api_private.submit(p_org,p_key,p_version,p_code,p_first,p_last,p_email,p_beneficiaries,p_contact) $q$;
create function public.membership_record_verified_receipt(p_app uuid,p_revision integer,p_number text,p_source text,p_cents bigint)
returns void language sql security invoker set search_path='' as $q$ select membership_api_private.record_receipt(p_app,p_revision,p_number,p_source,p_cents) $q$;
create function public.membership_review_request(p_app uuid,p_revision integer,p_reference text,p_eligibility_confirmed boolean default false)
returns uuid language sql security invoker set search_path='' as $q$ select membership_api_private.review(p_app,p_revision,p_reference,p_eligibility_confirmed) $q$;
revoke all on function public.membership_submit_request(uuid,text,text,text,text,text,text,jsonb,jsonb),public.membership_record_verified_receipt(uuid,integer,text,text,bigint),public.membership_review_request(uuid,integer,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.membership_submit_request(uuid,text,text,text,text,text,text,jsonb,jsonb),public.membership_record_verified_receipt(uuid,integer,text,text,bigint),public.membership_review_request(uuid,integer,text,boolean) to authenticated;
commit;
