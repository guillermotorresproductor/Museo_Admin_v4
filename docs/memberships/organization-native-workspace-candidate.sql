-- Candidate only, after intake/status/executive integration. Native CENTRAL workspace.
begin;
create function membership_api_private.workspace(p_org uuid,p_after uuid default null,p_selected uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $workspace$
declare result jsonb;
begin
 perform membership_api_private.require_actor(p_org,'memberships.manage');
 with entries as not materialized (
 select a.id as "applicationId",a.revision,membership_workflow.display_state(a.state,(select c.status from public.executive_cases c where c.organization_id=a.organization_id and c.id=a.executive_case_id)) as state,a.plan_code as "planCode",a.expected_cents as "expectedCents",
 (m.amount_paid*100)::bigint as "paidCents",a.currency,
 exists(select 1 from membership_workflow.verified_receipts r where r.organization_id=p_org and r.application_id=a.id and r.amount_cents=a.expected_cents) as "receiptVerified",
 a.executive_case_id as "executiveCaseId",case when a.state='approved' then m.member_number else null end as "memberNumber",
 coalesce(nullif(btrim(m.organization_name),''),m.first_name||' '||m.last_name) as "holderName",
 a.effective_start as "startDate",a.effective_end as "expirationDate"
 from membership_workflow.applications a join public.museum_members m on m.organization_id=a.organization_id and m.id=a.member_id
 where a.organization_id=p_org
 ), windowed as (select * from entries where p_after is null or "applicationId">p_after order by "applicationId" limit 51),
 page as (select * from windowed order by "applicationId" limit 50)
 select jsonb_build_object(
 'organizationId',p_org,
 'plans',coalesce((select jsonb_agg(jsonb_build_object('code',p.code,'priceCents',(p.price*100)::bigint,'siblingCents',case when p.sibling_price is null then null else (p.sibling_price*100)::bigint end,'familyGroups',case when p.code='familiar' then 1 else coalesce(b.families,0) end) order by p.code)
 from public.membership_plans p left join membership_workflow.benefit_policy_selection s on s.organization_id=p.organization_id and s.plan_code=p.code left join membership_workflow.benefit_policies b on b.organization_id=s.organization_id and b.plan_code=s.plan_code and b.version=s.version where p.organization_id=p_org and p.is_active and ((p.billing_period='annual' and (p.code in ('individual','familiar','pequenos-melomanos','comunidad-especial','cortesia-anual') or (p.code in ('amigo-musica','colaborador-cultural','socio-ejecutivo') and b.version is not null) or (p.code in ('patrocinador','corporativo','benefactor') and exists(select 1 from membership_workflow.corporate_policy_selection cs join membership_workflow.corporate_policies cp using(organization_id,plan_code,version) where cs.organization_id=p_org and cs.plan_code=p.code and cp.approved_at<=clock_timestamp() and coalesce(public.user_has_organization_permission(cp.approved_by,p_org,'executive.case.decide'),false))))) or (p.billing_period='annual_from' and p.code='mecenas-musical' and p.price>=25000) or (p.billing_period='one_time' and p.code in ('socio-fundador','fundador-distinguido','fundador-patron') and b.version is not null and exists(select 1 from membership_workflow.founder_policy_selection fs join membership_workflow.founder_policies fp using(organization_id,version) where fs.organization_id=p_org and (clock_timestamp() at time zone 'America/Puerto_Rico')::date between fp.inaugural_start and fp.inaugural_end and fp.approved_at<=clock_timestamp() and coalesce(public.user_has_organization_permission(fp.approved_by,p_org,'executive.case.decide'),false))))),'[]'::jsonb),
 'applications',coalesce((select jsonb_agg(to_jsonb(q) order by q."applicationId") from page q),'[]'::jsonb),
 'after',p_after,
 'nextCursor',case when (select count(*) from windowed)>50 then (select "applicationId" from page order by "applicationId" desc limit 1) else null end,
 'selected',case when p_selected is null then null else (select to_jsonb(e) from entries e where e."applicationId"=p_selected) end
 ) into result;
 return result;
end $workspace$;
revoke all on function membership_api_private.workspace(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function membership_api_private.workspace(uuid,uuid,uuid) to authenticated;
create function public.membership_native_workspace(p_org uuid,p_after uuid default null,p_selected uuid default null)
returns jsonb language sql security invoker set search_path='' as $wrapper$ select membership_api_private.workspace(p_org,p_after,p_selected) $wrapper$;
revoke all on function public.membership_native_workspace(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.membership_native_workspace(uuid,uuid,uuid) to authenticated;
commit;
