-- MEM-10: exact receipt lookup, not a directory or open search.
begin;
create function public.service_bridge_membership_finance_target(p_source text,p_museum uuid,p_user uuid,p_proof jsonb)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare tenant uuid;actor uuid;n integer;aid uuid;mid uuid;claim membership_workflow.receipt_claims%rowtype;
 a membership_workflow.applications%rowtype;r membership_workflow.verified_receipts%rowtype;
 l membership_workflow.finance_links%rowtype;i membership_workflow.renewal_intents%rowtype;
 rr membership_workflow.renewal_receipts%rowtype;c membership_workflow.renewal_completions%rowtype;
 v membership_workflow.renewal_reviews%rowtype; actions jsonb:='[]'::jsonb; current_case text; member_number_value text;
begin
 if auth.jwt()->>'role' is distinct from 'service_role' or p_source is distinct from 'lonpdmxdvbxuagqxztig' then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select count(*),(array_agg(o.organization_id))[1],(array_agg(lk.instituva_user_id))[1] into n,tenant,actor
 from public.museo_organization_links o join public.museo_identity_links lk on lk.museo_project_ref=o.museo_project_ref and lk.organization_id=o.organization_id
 where o.museo_project_ref=p_source and o.museum_id=p_museum and o.status='active' and lk.museo_user_id=p_user and lk.status='active';
 if n<>1 or not exists(select 1 from membership_workflow.enforced_organizations where organization_id=tenant)
 or not exists(select 1 from auth.users where id=actor and deleted_at is null and (banned_until is null or banned_until<=now()))
 or not coalesce(public.user_has_organization_permission(actor,tenant,'finance.read'),false)
 or not coalesce(public.user_has_organization_permission(actor,tenant,'finance.write'),false)
 or not coalesce(public.user_has_organization_permission(actor,tenant,'memberships.manage'),false)
 or not coalesce(public.user_credential_gate_open(actor,tenant),false) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if jsonb_typeof(p_proof) is distinct from 'object' or coalesce(p_proof->>'state','') not in ('attested','requires_review') or p_proof->>'museumId' is distinct from p_museum::text or p_proof->>'currency' is distinct from 'USD' then raise exception 'PROOF_MISMATCH';end if;
 begin aid:=(p_proof->>'attestationId')::uuid;mid:=(p_proof->>'movementId')::uuid;exception when invalid_text_representation then raise exception 'PROOF_MISMATCH';end;
 if aid is null or mid is null then raise exception 'PROOF_MISMATCH';end if;
 select * into claim from membership_workflow.receipt_claims where organization_id=tenant and receipt_number=p_proof->>'receiptNumber' and source_reference=p_proof->>'evidenceReference';
 if not found then return jsonb_build_object('state','not_found');end if;
 if claim.source_kind='initial' then
  select * into a from membership_workflow.applications where organization_id=tenant and id=claim.source_id;
  if not found then return jsonb_build_object('state','not_found');end if;
  select * into r from membership_workflow.verified_receipts where organization_id=tenant and application_id=a.id and revision=case a.state when 'pending_review' then a.revision+1 when 'approved' then a.revision-1 else a.revision end;
  if not found or r.receipt_number is distinct from claim.receipt_number or r.source_reference is distinct from claim.source_reference or r.currency<>'USD' or r.amount_cents<>a.expected_cents or p_proof->'amountCents' is distinct from to_jsonb(r.amount_cents) then return jsonb_build_object('state','not_found');end if;
  select * into l from membership_workflow.finance_links where organization_id=tenant and application_id=a.id;
  if found then
   if l.source_project<>p_source or l.source_museum<>p_museum or l.attestation_id<>aid or l.movement_id<>mid then return jsonb_build_object('state','requires_review');end if;
   actions:='["recheck"]'::jsonb;
  elsif p_proof->>'state'='attested' and a.state in ('pending_review','pending_approval','approved') then actions:='["link"]'::jsonb;end if;
  select member_number into member_number_value from public.museum_members where organization_id=tenant and id=a.member_id and a.state='approved';
  return jsonb_build_object('state','matched','targetId',a.id,'kind','initial','planCode',a.plan_code,'memberNumber',member_number_value,'amountCents',r.amount_cents,'actions',actions);
 end if;
 select * into i from membership_workflow.renewal_intents where organization_id=tenant and id=claim.source_id;
 if not found then return jsonb_build_object('state','not_found');end if;
 select * into rr from membership_workflow.renewal_receipts where organization_id=tenant and intent_id=i.id;
 if not found or rr.receipt_number is distinct from claim.receipt_number or rr.source_reference is distinct from claim.source_reference or rr.currency<>'USD' or rr.amount_cents<>i.expected_cents or p_proof->'amountCents' is distinct from to_jsonb(rr.amount_cents) then return jsonb_build_object('state','not_found');end if;
 select * into c from membership_workflow.renewal_completions where organization_id=tenant and intent_id=i.id;
 if found then
  if c.source_project<>p_source or c.source_museum<>p_museum or c.attestation_id<>aid or c.movement_id<>mid then return jsonb_build_object('state','requires_review');end if;
  -- Historical completion is not current financial reconciliation.
  return jsonb_build_object('state',case when p_proof->>'state'='attested' then 'completed' else 'requires_review' end);
 end if;
 select * into v from membership_workflow.renewal_reviews where organization_id=tenant and intent_id=i.id;
 if found then select status into current_case from public.executive_cases where organization_id=tenant and id=v.case_id and source_resource_type='membership_renewal_intent' and source_resource_id=i.id;end if;
 if current_case='approved' and p_proof->>'state'='attested' and (clock_timestamp() at time zone 'America/Puerto_Rico')::date>i.previous_expiration_date then actions:='["renewal"]'::jsonb;end if;
 select member_number into member_number_value from public.museum_members where organization_id=tenant and id=i.member_id;
 return jsonb_build_object('state','matched','targetId',i.id,'kind','renewal','planCode',i.plan_code,'memberNumber',member_number_value,'amountCents',rr.amount_cents,'actions',actions);
end $f$;
revoke all on function public.service_bridge_membership_finance_target(text,uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.service_bridge_membership_finance_target(text,uuid,uuid,jsonb) to service_role;
commit;
