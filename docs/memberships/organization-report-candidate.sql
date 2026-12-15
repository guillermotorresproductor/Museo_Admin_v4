-- MEM-07 read-only reporting candidate. No ledger, receipt, membership or renewal writes.
begin;
create function membership_workflow.report_snapshot(p_org uuid,p_days integer,p_offset integer,p_include_due boolean)
returns jsonb language plpgsql security invoker set search_path='' as $f$
declare d date:=(clock_timestamp() at time zone 'America/Puerto_Rico')::date; answer jsonb;
begin
 if p_days is null or p_days not between 1 and 90 or p_offset is null or p_offset not between 0 and 1000000 then raise exception 'INVALID_REPORT_RANGE';end if;
 with classified as (
 select a.id,a.plan_code,a.state,a.effective_end,m.member_number,m.status,m.expiration_date,
 case when a.state='pending_review' then 'pending_review'
 when a.state='pending_approval' then case when c.status in ('rejected','returned','cancelled') then 'decision_review' else 'pending_approval' end
 when m.status in ('Inactivo') then 'inactive'
 when a.effective_start is null or a.effective_end is null or m.start_date is null or m.expiration_date is null
 or a.effective_start is distinct from m.start_date or a.effective_end is distinct from m.expiration_date then 'review'
 when a.effective_end<d then 'expired'
 when a.effective_start>d or m.status is distinct from 'Activo' then 'review'
 else 'active' end as category,
 case when a.plan_code in ('socio-fundador','fundador-distinguido','fundador-patron') then 'founder_policy_required'
 when a.plan_code in ('patrocinador','corporativo','benefactor','mecenas-musical') then 'corporate_or_agreement_policy_required'
 when a.plan_code='cortesia-anual' then 'courtesy_authorization_required'
 else 'annual_review_required' end as renewal_route
 from membership_workflow.applications a
 join public.museum_members m on m.organization_id=a.organization_id and m.id=a.member_id
 left join public.executive_cases c on c.organization_id=a.organization_id and c.id=a.executive_case_id
 where a.organization_id=p_org
 ), due as (
 select id,member_number,plan_code,effective_end,category,renewal_route
 from classified where category='expired' or (category='active' and effective_end<=d+p_days)
 )
 select jsonb_build_object('organizationId',p_org,'asOf',d,'days',p_days,'offset',p_offset,
 'total',(select count(*) from classified),
 'counts',(select jsonb_build_object('active',count(*) filter(where category='active'),'expired',count(*) filter(where category='expired'),'pendingReview',count(*) filter(where category='pending_review'),'pendingApproval',count(*) filter(where category='pending_approval'),'decisionReview',count(*) filter(where category='decision_review'),'inactive',count(*) filter(where category='inactive'),'requiresReview',count(*) filter(where category='review'),'expiring',count(*) filter(where category='active' and effective_end<=d+p_days)) from classified),
 'byPlan',coalesce((select jsonb_agg(to_jsonb(t) order by t."planCode") from (select plan_code as "planCode",count(*) as total,count(*) filter(where category='active') as active,count(*) filter(where category='expired') as expired from classified group by plan_code)t),'[]'::jsonb),
 'dueTotal',(select count(*) from due),
 'due',case when p_include_due then coalesce((select jsonb_agg(to_jsonb(t) order by t."expirationDate",t."applicationId") from (select id as "applicationId",member_number as "memberNumber",plan_code as "planCode",effective_end as "expirationDate",category,renewal_route as "renewalRoute" from due order by effective_end,id limit 50 offset p_offset)t),'[]'::jsonb) else '[]'::jsonb end,
 'scope','governed_membership_applications','financialTotalsIncluded',false) into answer;
 return answer;
end $f$;
revoke all on function membership_workflow.report_snapshot(uuid,integer,integer,boolean) from public,anon,authenticated,service_role;
create function membership_api_private.membership_report(p_org uuid,p_days integer,p_offset integer default 0)
returns jsonb language plpgsql security definer set search_path='' as $f$
begin
 perform membership_api_private.require_actor(p_org,'memberships.manage');
 return membership_workflow.report_snapshot(p_org,p_days,p_offset,true);
end $f$;
revoke all on function membership_api_private.membership_report(uuid,integer,integer) from public,anon,authenticated,service_role;
grant execute on function membership_api_private.membership_report(uuid,integer,integer) to authenticated;
create function public.membership_administrative_report(p_org uuid,p_days integer,p_offset integer default 0)
returns jsonb language sql security invoker set search_path='' as $f$ select membership_api_private.membership_report(p_org,p_days,p_offset) $f$;
revoke all on function public.membership_administrative_report(uuid,integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.membership_administrative_report(uuid,integer,integer) to authenticated;
commit;
