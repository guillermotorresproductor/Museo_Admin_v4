\set ON_ERROR_STOP on
-- Runs after the disposable legacy finance evidence fixture only.
create table public.museums(id uuid primary key);
\ir ../docs/memberships/legacy-finance-attestation-candidate.sql
begin;
do $test$
declare
 m uuid:='a1000000-0000-4000-8000-000000000001'; other uuid:='a1000000-0000-4000-8000-000000000002';
 u uuid:='a2000000-0000-4000-8000-000000000001'; v uuid:='a2000000-0000-4000-8000-000000000002';
 s uuid:='a3000000-0000-4000-8000-000000000001'; t uuid:='a3000000-0000-4000-8000-000000000002';
 l uuid:='a4000000-0000-4000-8000-000000000001'; ll uuid:='a4000000-0000-4000-8000-000000000002';
 f uuid:='a5000000-0000-4000-8000-000000000001'; g uuid:='a5000000-0000-4000-8000-000000000002'; h uuid:='a5000000-0000-4000-8000-000000000003';
 d date:=(clock_timestamp() at time zone 'America/Puerto_Rico')::date;
 a uuid; original jsonb; page jsonb; second_page jsonb;
begin
 insert into public.museums values(m),(other);
 insert into public.test_finance_access values(u,m,true,true,true),(v,other,true,true,true);
 insert into auth.sessions values(s,u,null),(t,v,null);
 insert into public.finance_budget_lines values(l,m,'income'),(ll,other,'income');
 insert into public.finance_movements values(f,m,l,d,50,null),(g,m,l,d,50,null),(h,other,ll,d,50,null);
 update public.finance_budget_lines set name='Partida ficticia' where id=l;
 update public.finance_movements set description='Ingreso ficticio' where id=f;
 for k in 1..26 loop
  insert into public.finance_movements(id,museum_id,budget_line_id,occurred_on,amount,voided_at,description) values(gen_random_uuid(),m,l,d,50,null,'Coincidencia ficticia '||k);
 end loop;
 select jsonb_agg(to_jsonb(x) order by x.id) into original from public.finance_movements x;
 if has_table_privilege('authenticated','membership_finance_private.receipt_attestations','INSERT') or has_function_privilege('anon','public.membership_attest_finance_receipt(uuid,text,text,date,bigint,boolean)','EXECUTE') then raise exception 'EXCESS_GRANT';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'session_id',s,'role','authenticated')::text,true);
 set local role authenticated;
 begin perform public.membership_attest_finance_receipt(f,'R-1','synthetic-ref',d,5000,true);raise exception 'UNENROLLED_ALLOWED';exception when insufficient_privilege then null;end;
 reset role;
 insert into membership_finance_private.enrolled_museums values(m),(other);
 set local role authenticated;
 begin perform public.membership_attest_finance_receipt(h,'R-1','synthetic-ref',d,5000,true);raise exception 'CROSS_TENANT_ALLOWED';exception when insufficient_privilege then null;end;
 begin perform public.membership_attest_finance_receipt(f,'R-1','synthetic-ref',d,4999,true);raise exception 'BAD_AMOUNT_ALLOWED';exception when others then if sqlerrm<>'MOVEMENT_MISMATCH' then raise;end if;end;
 begin perform public.membership_attest_finance_receipt(f,'R-1','synthetic-ref',d,5000,false);raise exception 'UNATTESTED_ALLOWED';exception when others then if sqlerrm<>'INVALID_EVIDENCE' then raise;end if;end;
 page:=public.membership_search_finance_movements(d,5000);
 if jsonb_array_length(page->'rows')<>25 or page->>'nextCursor' is null then raise exception 'SEARCH_PAGE_WRONG';end if;
 second_page:=public.membership_search_finance_movements(d,5000,(page->>'nextCursor')::uuid);
 if jsonb_array_length(second_page->'rows')<>3 or second_page->>'nextCursor' is not null or ((page->'rows')||(second_page->'rows'))::text like '%'||h::text||'%' then raise exception 'SEARCH_SCOPE_WRONG';end if;
 if (select count(distinct x->>'movementId') from jsonb_array_elements((page->'rows')||(second_page->'rows')) x)<>28 then raise exception 'SEARCH_DUPLICATE';end if;
 if jsonb_array_length(public.membership_search_finance_movements(d,4999)->'rows')<>0 then raise exception 'SEARCH_AMOUNT_WRONG';end if;
 if has_function_privilege('anon','public.membership_search_finance_movements(date,bigint,uuid)','EXECUTE') then raise exception 'SEARCH_GRANT_WRONG';end if;
 if public.membership_find_finance_attestation(f)->>'state'<>'not_found' then raise exception 'FALSE_ATTESTATION';end if;
 begin perform public.membership_find_finance_attestation(h);raise exception 'FOREIGN_LOOKUP_ALLOWED';exception when insufficient_privilege then null;end;
 a:=public.membership_attest_finance_receipt(f,' R-1 ','synthetic-ref',d,5000,true);
 if public.membership_attest_finance_receipt(f,'r-1','synthetic-ref',d,5000,true) is distinct from a then raise exception 'REPLAY_FAILED';end if;
 if public.membership_finance_attestation_status(a)->>'state'<>'attested' then raise exception 'BAD_STATUS';end if;
 if public.membership_find_finance_attestation(f) is distinct from public.membership_finance_attestation_status(a) then raise exception 'RECOVERY_FAILED';end if;
 begin perform public.membership_attest_finance_receipt(g,'R-1','another-ref',d,5000,true);raise exception 'DUPLICATE_RECEIPT';exception when sqlstate 'PT409' then null;end;
 begin perform public.membership_attest_finance_receipt(f,'R-2','another-ref',d,5000,true);raise exception 'DUPLICATE_MOVEMENT';exception when sqlstate 'PT409' then null;end;
 begin perform public.membership_attest_finance_receipt(g,'R-2','synthetic-ref',d,5000,true);raise exception 'DUPLICATE_EVIDENCE';exception when sqlstate 'PT409' then null;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',v,'session_id',t,'role','authenticated')::text,true);
 begin perform public.membership_finance_attestation_status(a);raise exception 'CROSS_READ_ALLOWED';exception when insufficient_privilege then null;end;
 reset role;
 if (select jsonb_agg(to_jsonb(x) order by x.id) from public.finance_movements x) is distinct from original then raise exception 'FINANCE_CHANGED';end if;
 if (select count(*) from membership_finance_private.receipt_attestations)<>1 then raise exception 'DUPLICATE_ATTESTATION';end if;
 begin update membership_finance_private.receipt_attestations set amount_cents=1 where id=a;raise exception 'MUTATION_ALLOWED';exception when others then if sqlerrm<>'ATTESTATION_IMMUTABLE' then raise;end if;end;
 -- Simulate an existing authorized ledger void on synthetic row, not by the attestation RPC.
 update public.finance_movements set voided_at=now() where id=f;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'session_id',s,'role','authenticated')::text,true);
 set local role authenticated;
 if public.membership_finance_attestation_status(a)->>'state'<>'requires_review' then raise exception 'VOID_NOT_DETECTED';end if;
 if public.membership_find_finance_attestation(f)->>'state'<>'requires_review' then raise exception 'VOID_LOOKUP_FAILED';end if;
 begin perform public.membership_attest_finance_receipt(g,'R-1','new-ref',d,5000,true);raise exception 'VOID_REUSE_ALLOWED';exception when sqlstate 'PT409' then null;end;
 reset role;
 delete from auth.sessions where id=s;
 set local role authenticated;
 begin perform public.membership_search_finance_movements(d,5000);raise exception 'REVOKED_SEARCH_ALLOWED';exception when insufficient_privilege then null;end;
 begin perform public.membership_finance_attestation_status(a);raise exception 'REVOKED_SESSION_ALLOWED';exception when insufficient_privilege then null;end;
 reset role;
end $test$;
rollback;
