-- Candidate only. Resolve one opaque key from the same authenticated submitter.
-- Explicit close is serialized with submission: either a committed application exists,
-- or the key becomes permanently unusable. No member, receipt or application is deleted.
begin;
create function membership_api_private.recover_request(p_org uuid,p_key text,p_close boolean)
returns jsonb language plpgsql security definer set search_path='' as $recover$
declare u uuid; a membership_workflow.applications%rowtype; k membership_workflow.closed_request_keys%rowtype;
begin
 u:=membership_api_private.require_actor(p_org,'memberships.manage');
 if p_key is null or length(btrim(p_key)) not between 1 and 100 or p_close is null then raise exception 'INVALID_REQUEST';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||btrim(p_key),0));
 select * into a from membership_workflow.applications where organization_id=p_org and request_key=btrim(p_key);
 if found then
  if a.submitted_by is distinct from u then raise exception 'FORBIDDEN';end if;
  return jsonb_build_object('state','found','applicationId',a.id);
 end if;
 select * into k from membership_workflow.closed_request_keys where organization_id=p_org and request_key=btrim(p_key);
 if found then
  if k.closed_by is distinct from u then raise exception 'FORBIDDEN';end if;
  return jsonb_build_object('state','closed','applicationId',null);
 end if;
 if p_close then
  insert into membership_workflow.closed_request_keys(organization_id,request_key,closed_by) values(p_org,btrim(p_key),u);
  return jsonb_build_object('state','closed','applicationId',null);
 end if;
 return jsonb_build_object('state','not_found','applicationId',null);
end $recover$;
revoke all on function membership_api_private.recover_request(uuid,text,boolean) from public,anon,authenticated,service_role;
grant execute on function membership_api_private.recover_request(uuid,text,boolean) to authenticated;
create function public.membership_recover_request(p_org uuid,p_key text,p_close boolean default false)
returns jsonb language sql security invoker set search_path='' as $wrapper$
 select membership_api_private.recover_request(p_org,p_key,p_close)
$wrapper$;
revoke all on function public.membership_recover_request(uuid,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.membership_recover_request(uuid,text,boolean) to authenticated;
commit;
