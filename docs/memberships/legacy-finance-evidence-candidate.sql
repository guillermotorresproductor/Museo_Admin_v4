-- MEM-04 candidate, legacy museum_id only. Read-only, no financial posting.
-- Execute only after isolated certification. The existing RLS remains authoritative.
begin;
create function public.membership_finance_movement_evidence(p_movement uuid)
returns jsonb language plpgsql stable security invoker set search_path='' as $evidence$
declare museum uuid:=public.current_user_museum_id(); movement record;
begin
 if auth.uid() is null or museum is null or p_movement is null
 or not coalesce(public.has_permission('finance.read'),false)
 or not coalesce(public.has_permission('finance.write'),false)
 or not coalesce(public.module_profile_allows('administration'),false) then
  raise exception 'FORBIDDEN' using errcode='42501';
 end if;
 select m.id,m.museum_id,m.budget_line_id,m.occurred_on,m.amount,m.voided_at,b.record_type
 into movement
 from public.finance_movements m
 join public.finance_budget_lines b on b.id=m.budget_line_id and b.museum_id=m.museum_id
 where m.id=p_movement and m.museum_id=museum;
 -- Missing and foreign records are indistinguishable.
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if movement.voided_at is not null then return jsonb_build_object('state','blocked','reason','MOVEMENT_VOIDED');end if;
 if movement.record_type is distinct from 'income' then return jsonb_build_object('state','blocked','reason','NOT_INCOME');end if;
 if movement.amount is null or movement.amount<=0 or movement.amount*100<>trunc(movement.amount*100) or movement.amount*100>9007199254740991 then
  return jsonb_build_object('state','blocked','reason','INVALID_AMOUNT');
 end if;
 return jsonb_build_object('state','eligible_for_review','museumId',movement.museum_id,'movementId',movement.id,
 'budgetLineId',movement.budget_line_id,'occurredOn',movement.occurred_on,'amountCents',(movement.amount*100)::bigint,
 'receiptMatched',false);
end $evidence$;
revoke all on function public.membership_finance_movement_evidence(uuid) from public,anon,authenticated,service_role;
grant execute on function public.membership_finance_movement_evidence(uuid) to authenticated;
commit;
