-- Metadata-only observed production finance RPC and dependencies. LAB ONLY; never deploy.
CREATE OR REPLACE FUNCTION public.finance_movement_assert_line(p_museum uuid, p_budget_line_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_budget_line_id is null or not exists (
    select 1
    from public.finance_budget_lines
    where id = p_budget_line_id
      and museum_id = p_museum
  ) then
    raise exception 'Budget line not found' using errcode = '42501';
  end if;
end
$function$;

CREATE OR REPLACE FUNCTION public.finance_movement_audit(p_museum uuid, p_action text, p_record_id uuid, p_old jsonb, p_new jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor_column text;
  audit_id uuid;
begin
  select a.attname into actor_column
  from pg_attribute a
  where a.attrelid = 'public.audit_logs'::regclass
    and not a.attisdropped
    and a.attname in ('user_id', 'actor_user_id')
  order by case a.attname when 'user_id' then 0 else 1 end
  limit 1;
  if actor_column is null then
    raise exception 'Audit schema unavailable' using errcode = '55000';
  end if;
  execute format(
    'insert into public.audit_logs (museum_id, %I, action, table_name, record_id, old_value, new_value)
     values ($1, $2, $3, $4, $5, $6, $7)
     returning id',
    actor_column
  )
  into audit_id
  using p_museum, auth.uid(), p_action, 'finance_movements', p_record_id, p_old, p_new;
  return audit_id;
end
$function$;

CREATE OR REPLACE FUNCTION public.finance_movement_payload(p_row finance_movements, p_audit_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'id', p_row.id,
    'museum_id', p_row.museum_id,
    'budget_line_id', p_row.budget_line_id,
    'occurred_on', p_row.occurred_on,
    'amount', p_row.amount,
    'description', p_row.description,
    'created_by', p_row.created_by,
    'created_at', p_row.created_at,
    'idempotency_key', p_row.idempotency_key,
    'voided_at', p_row.voided_at,
    'voided_by', p_row.voided_by,
    'void_reason', p_row.void_reason,
    'audit_id', p_audit_id
  );
$function$;

CREATE OR REPLACE FUNCTION public.finance_movement_require_museum()
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  museum uuid := public.current_user_museum_id();
begin
  if auth.uid() is null
     or museum is null
     or not public.has_permission('finance.read')
     or not public.has_permission('finance.write')
     or not public.module_profile_allows('administration') then
    raise exception 'Missing financial authorization' using errcode = '42501';
  end if;
  return museum;
end
$function$;

CREATE OR REPLACE FUNCTION public.finance_movement_same_economics(p_row finance_movements, p_budget_line_id uuid, p_occurred_on date, p_amount numeric, p_description text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select p_row.budget_line_id is not distinct from p_budget_line_id
     and p_row.occurred_on is not distinct from p_occurred_on
     and p_row.amount is not distinct from p_amount
     and p_row.description is not distinct from p_description;
$function$;

CREATE OR REPLACE FUNCTION public.finance_movement_validate_amount(p_amount numeric)
 RETURNS void
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
begin
  if p_amount is null
     or p_amount <= 0
     or round(p_amount, 2) <> p_amount
     or p_amount >= power(10::numeric, 12)
     or p_amount::text in ('NaN', 'Infinity', '-Infinity') then
    raise exception 'Invalid amount' using errcode = '22023';
  end if;
end
$function$;

CREATE OR REPLACE FUNCTION public.finance_movement_validate_description(p_description text)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
begin
  if p_description is null then
    return '';
  end if;
  if char_length(p_description) > 500 then
    raise exception 'Invalid description' using errcode = '22023';
  end if;
  return p_description;
end
$function$;

CREATE OR REPLACE FUNCTION public.post_finance_movement(p_budget_line_id uuid, p_occurred_on date, p_amount numeric, p_description text, p_idempotency_key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  museum uuid;
  description text;
  existing public.finance_movements;
  created public.finance_movements;
  audit_id uuid;
begin
  museum := public.finance_movement_require_museum();
  if p_occurred_on is null or p_idempotency_key is null then
    raise exception 'Invalid movement' using errcode = '22023';
  end if;
  perform public.finance_movement_validate_amount(p_amount);
  description := public.finance_movement_validate_description(p_description);
  perform public.finance_movement_assert_line(museum, p_budget_line_id);

  select * into existing
  from public.finance_movements
  where museum_id = museum
    and idempotency_key = p_idempotency_key
  for update;
  if found then
    if public.finance_movement_same_economics(existing, p_budget_line_id, p_occurred_on, p_amount, description) then
      return public.finance_movement_payload(existing, null);
    end if;
    raise exception 'IDEMPOTENCY_CONFLICT' using errcode = 'P0001';
  end if;

  begin
    insert into public.finance_movements (
      museum_id, budget_line_id, occurred_on, amount, description, created_by, idempotency_key
    ) values (
      museum, p_budget_line_id, p_occurred_on, p_amount, description, auth.uid(), p_idempotency_key
    )
    returning * into created;
  exception
    when unique_violation then
      if sqlerrm not like '%finance_movements_museum_idempotency_key%' then
        raise;
      end if;
      select * into existing
      from public.finance_movements
      where museum_id = museum
        and idempotency_key = p_idempotency_key;
      if found and public.finance_movement_same_economics(existing, p_budget_line_id, p_occurred_on, p_amount, description) then
        return public.finance_movement_payload(existing, null);
      end if;
      raise exception 'IDEMPOTENCY_CONFLICT' using errcode = 'P0001';
  end;

  audit_id := public.finance_movement_audit(
    museum,
    'finance_movement_post',
    created.id,
    null,
    jsonb_build_object(
      'budget_line_id', created.budget_line_id,
      'occurred_on', created.occurred_on,
      'amount', created.amount,
      'description', created.description
    )
  );
  return public.finance_movement_payload(created, audit_id);
end
$function$;
