create function public.current_support_context()
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',p.id,'full_name',p.full_name,'role',p.role,
    'museum_id',m.id,'status','active')
  from public.profiles p join public.museums m on m.id=instituva_support.assigned_museum()
  where p.id=auth.uid() and p.role='instituva_support'
$$;
revoke all on function public.current_support_context() from public, anon;
grant execute on function public.current_support_context() to authenticated;
