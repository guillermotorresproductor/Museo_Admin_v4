do $migration$
declare source text; definition text; revised text;
begin
  select p.prosrc, pg_get_functiondef(p.oid) into strict source,definition
  from pg_proc p where p.oid='public.finance_document_can_decide()'::regprocedure
    and p.prolang=(select oid from pg_language where lanname='sql');
  revised:=format('select case when instituva_support.is_technician() then instituva_support.assigned_museum() is not null else (%s) end',regexp_replace(source,'[;[:space:]]+$',''));
  execute replace(definition,source,revised);
end;
$migration$;
