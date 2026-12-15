-- Supplemental disposable schema fields matching the canonical Development projection.
alter table public.museum_members add column first_name text,add column last_name text,add column email text,add column created_by uuid,add column phone text,add column organization_name text,add column email_consent boolean not null default false,add column sms_consent boolean not null default false,add column analytics_consent boolean not null default false,add column consent_updated_at timestamptz;
alter table public.membership_plans add column price numeric(12,2),add column sibling_price numeric(12,2);
-- Stubs of existing executive functions. Real implementation is separately verified in full Supabase.
create function public.create_executive_case(uuid,text,text,uuid,text,text,text,timestamptz)
returns uuid language plpgsql as $case$
declare cid uuid:=gen_random_uuid();
begin
 if not public.user_has_organization_permission(auth.uid(),$1,'executive.case.submit') then raise exception 'FORBIDDEN';end if;
 insert into public.executive_cases values(cid,$1,$3,$4,'draft');return cid;
end $case$;
create function public.submit_executive_case(uuid) returns boolean language plpgsql as $case$
begin update public.executive_cases set status='in_review' where id=$1 and status='draft';return found;end $case$;
create function public.mark_executive_case_ready(uuid) returns boolean language plpgsql as $case$
begin update public.executive_cases set status='ready_for_approval' where id=$1 and status='in_review';return found;end $case$;
