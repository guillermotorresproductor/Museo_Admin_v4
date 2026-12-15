\set ON_ERROR_STOP on
begin;
do $test$
declare org uuid:=gen_random_uuid();other uuid:=gen_random_uuid();actor uuid:=gen_random_uuid();sess uuid:=gen_random_uuid();m uuid;a uuid;target uuid;foreign_app uuid;first_page jsonb;second_page jsonb;third_page jsonb;selected_page jsonb;cursor_value uuid;
begin
 insert into public.organizations values(org),(other);
 insert into membership_workflow.enforced_organizations values(org),(other);
 insert into auth.sessions values(sess,actor,null);
 insert into public.test_permissions values(actor,org,'memberships.manage');
 insert into public.membership_plans(organization_id,code,is_active,billing_period,price) values(org,'individual',true,'annual',50);
 for i in 1..125 loop
  m:=gen_random_uuid();a:=gen_random_uuid();
  insert into public.museum_members(id,organization_id,member_number,plan_code,status,amount_paid,first_name,last_name) values(m,org,'PENDING-'||i,'individual','Pendiente',0,'Persona','Ficticia');
  insert into membership_workflow.applications(id,organization_id,member_id,request_key,catalog_version,plan_code,expected_cents,currency,submitted_by) values(a,org,m,'page-'||i,'v1','individual',5000,'USD',actor);
 end loop;
 select id into target from membership_workflow.applications where organization_id=org order by id desc limit 1;
 m:=gen_random_uuid();foreign_app:=gen_random_uuid();
 insert into public.museum_members(id,organization_id,member_number,plan_code,status,amount_paid,first_name,last_name) values(m,other,'PENDING-OTHER','individual','Pendiente',0,'PRIVADO','TEST');
 insert into membership_workflow.applications(id,organization_id,member_id,request_key,catalog_version,plan_code,expected_cents,currency,submitted_by) values(foreign_app,other,m,'foreign','v1','individual',5000,'USD',actor);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'session_id',sess,'role','authenticated')::text,true);
 set local role authenticated;
 first_page:=public.membership_native_workspace(org,null,target);
 if jsonb_array_length(first_page->'applications')<>50 or first_page->'selected'->>'applicationId' is distinct from target::text or first_page->>'nextCursor' is null then raise exception 'FIRST_PAGE_WRONG';end if;
 cursor_value:=(first_page->>'nextCursor')::uuid;
 second_page:=public.membership_native_workspace(org,cursor_value,null);
 if jsonb_array_length(second_page->'applications')<>50 or second_page->>'nextCursor' is null then raise exception 'SECOND_PAGE_WRONG';end if;
 third_page:=public.membership_native_workspace(org,(second_page->>'nextCursor')::uuid,null);
 if jsonb_array_length(third_page->'applications')<>25 or third_page->>'nextCursor' is not null then raise exception 'LAST_PAGE_WRONG';end if;
 if (select count(distinct x->>'applicationId') from jsonb_array_elements((first_page->'applications')||(second_page->'applications')||(third_page->'applications')) x)<>125 then raise exception 'PAGE_DUPLICATE_OR_MISSING';end if;
 selected_page:=public.membership_native_workspace(org,null,foreign_app);
 if selected_page->'selected' is distinct from 'null'::jsonb or selected_page::text like '%PRIVADO%' then raise exception 'CROSS_SELECTION_ALLOWED';end if;
 begin perform public.membership_native_workspace(other,null,foreign_app);raise exception 'CROSS_PAGE_ALLOWED';exception when others then if sqlerrm<>'FORBIDDEN' then raise;end if;end;
 reset role;
end $test$;
rollback;
