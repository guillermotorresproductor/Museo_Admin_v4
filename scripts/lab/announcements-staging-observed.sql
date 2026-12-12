-- Exact function definitions observed in staging 2026-12-12, metadata only.
-- LAB ONLY: fixture tables/dependencies required; not a migration or deployable snapshot.
CREATE OR REPLACE FUNCTION public.archive_institutional_announcement(p_announcement_id uuid)
 RETURNS institutional_announcements
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  mid uuid := public.current_user_museum_id();
  before_row public.institutional_announcements;
  saved public.institutional_announcements;
begin
  if auth.uid() is null or mid is null then
    raise exception 'UNAUTHORIZED' using errcode = '42501';
  end if;
  if not public.can_publish_institutional_announcement() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  select * into before_row
  from public.institutional_announcements a
  where a.id = p_announcement_id
    and a.museum_id = mid
  for update;

  if before_row.id is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  -- Content remains immutable; only status may move to archived.
  update public.institutional_announcements a
  set status = 'archived',
      updated_at = now()
  where a.id = before_row.id
    and a.museum_id = mid
  returning * into saved;

  perform public.write_institutional_announcement_audit(
    mid,
    saved.id,
    'archive',
    jsonb_build_object('status', before_row.status),
    jsonb_build_object('status', saved.status)
  );

  return saved;
end;
$function$;

CREATE OR REPLACE FUNCTION public.can_publish_institutional_announcement()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select public.current_user_museum_id() is not null
    and not public.linked_employee_blocks_announcements()
    and (
      public.has_permission('announcements.publish')
      or public.is_admin_or_executive_profile()
    );
$function$;

CREATE OR REPLACE FUNCTION public.can_read_institutional_announcements()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select public.current_user_museum_id() is not null
    and not public.linked_employee_blocks_announcements()
    and (
      public.has_permission('announcements.read')
      or public.has_permission('announcements.publish')
      or public.has_permission('notifications.read.self')
      or public.is_admin_or_executive_profile()
    );
$function$;

CREATE OR REPLACE FUNCTION public.eligible_institutional_announcement_recipients(p_museum_id uuid)
 RETURNS TABLE(recipient_user_id uuid)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  -- Non-active linked employees are excluded BEFORE any role-based eligibility.
  select distinct p.id
  from public.profiles p
  where p.museum_id = p_museum_id
    and p.status = 'active'
    and not public.profile_has_nonactive_linked_employee(p.id, p_museum_id)
    and (
      public.profile_has_active_auth_linked_employee(p.id, p_museum_id)
      or public.profile_is_admin_or_executive(p.id, p_museum_id)
    );
$function$;

CREATE OR REPLACE FUNCTION public.linked_employee_blocks_announcements()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  -- Fail-closed: any linked employee that is not explicitly active blocks all announcement privileges,
  -- including Administrador / Ejecutivo / announcements.publish.
  select public.profile_has_nonactive_linked_employee(
    auth.uid(),
    public.current_user_museum_id()
  );
$function$;

CREATE OR REPLACE FUNCTION public.list_institutional_announcements(p_include_archived boolean DEFAULT false)
 RETURNS TABLE(id uuid, museum_id uuid, title text, body text, published_by uuid, author_name text, published_at timestamp with time zone, status text, read_at timestamp with time zone, can_archive boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  mid uuid := public.current_user_museum_id();
  publisher boolean := public.can_publish_institutional_announcement();
begin
  if auth.uid() is null or mid is null then
    raise exception 'UNAUTHORIZED' using errcode = '42501';
  end if;
  if not public.can_read_institutional_announcements() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  return query
  select
    a.id,
    a.museum_id,
    a.title,
    a.body,
    a.published_by,
    coalesce(nullif(btrim(p.full_name), ''), p.email, 'Autor institucional') as author_name,
    a.published_at,
    a.status,
    r.read_at,
    publisher as can_archive
  from public.institutional_announcements a
  left join public.profiles p on p.id = a.published_by
  left join public.institutional_announcement_recipients r
    on r.announcement_id = a.id
   and r.recipient_user_id = auth.uid()
   and r.museum_id = a.museum_id
  where a.museum_id = mid
    and (
      publisher
      or r.recipient_user_id is not null
    )
    and (p_include_archived or a.status = 'published' or publisher)
  order by a.published_at desc, a.created_at desc;
end;
$function$;

CREATE OR REPLACE FUNCTION public.mark_institutional_announcement_read(p_announcement_id uuid)
 RETURNS institutional_announcement_recipients
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  mid uuid := public.current_user_museum_id();
  actor uuid := auth.uid();
  recipient public.institutional_announcement_recipients;
begin
  if actor is null or mid is null then
    raise exception 'UNAUTHORIZED' using errcode = '42501';
  end if;
  if not public.can_read_institutional_announcements() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  update public.institutional_announcement_recipients r
  set read_at = coalesce(r.read_at, now())
  where r.announcement_id = p_announcement_id
    and r.museum_id = mid
    and r.recipient_user_id = actor
  returning * into recipient;

  if recipient.announcement_id is null then
    raise exception 'NOT_A_RECIPIENT' using errcode = '42501';
  end if;

  update public.employee_notifications n
  set read_at = coalesce(n.read_at, now())
  where n.museum_id = mid
    and n.recipient_user_id = actor
    and n.related_announcement_id = p_announcement_id;

  perform public.write_institutional_announcement_audit(
    mid,
    p_announcement_id,
    'read',
    null,
    jsonb_build_object('read_at', recipient.read_at, 'recipient_user_id', actor)
  );

  return recipient;
end;
$function$;

CREATE OR REPLACE FUNCTION public.protect_institutional_announcement_mutations()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if tg_op = 'DELETE' then
    raise exception 'ANNOUNCEMENT_DELETE_FORBIDDEN' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' then
    if new.museum_id is distinct from old.museum_id
      or new.title is distinct from old.title
      or new.body is distinct from old.body
      or new.published_by is distinct from old.published_by
      or new.published_at is distinct from old.published_at
    then
      if current_setting('role', true) is distinct from 'service_role'
         and pg_catalog.session_user not in ('postgres', 'supabase_admin') then
        if new.status is distinct from old.status
          and new.title is not distinct from old.title
          and new.body is not distinct from old.body
          and new.published_by is not distinct from old.published_by
          and new.published_at is not distinct from old.published_at
          and new.museum_id is not distinct from old.museum_id
        then
          return new;
        end if;
        raise exception 'ANNOUNCEMENT_CONTENT_IMMUTABLE' using errcode = '42501';
      end if;
    end if;
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.publish_institutional_announcement(p_title text, p_body text)
 RETURNS institutional_announcements
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  mid uuid := public.current_user_museum_id();
  actor uuid := auth.uid();
  saved public.institutional_announcements;
  recipient_count integer := 0;
  title_clean text := btrim(coalesce(p_title, ''));
  body_clean text := btrim(coalesce(p_body, ''));
begin
  if actor is null or mid is null then
    raise exception 'UNAUTHORIZED' using errcode = '42501';
  end if;
  if not public.can_publish_institutional_announcement() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if title_clean = '' or body_clean = '' then
    raise exception 'INVALID_ANNOUNCEMENT' using errcode = '22023';
  end if;

  insert into public.institutional_announcements (
    museum_id, title, body, published_by, published_at, status
  ) values (
    mid, title_clean, body_clean, actor, now(), 'published'
  )
  returning * into saved;

  insert into public.institutional_announcement_recipients (
    announcement_id, museum_id, recipient_user_id, notified_at
  )
  select saved.id, mid, r.recipient_user_id, now()
  from public.eligible_institutional_announcement_recipients(mid) r;

  get diagnostics recipient_count = row_count;
  if recipient_count < 1 then
    raise exception 'NO_ELIGIBLE_RECIPIENTS' using errcode = 'P0001';
  end if;

  insert into public.employee_notifications (
    museum_id, recipient_user_id, title, message, category, related_announcement_id, created_at
  )
  select
    mid,
    r.recipient_user_id,
    saved.title,
    left(saved.body, 280),
    'institutional_announcement',
    saved.id,
    now()
  from public.institutional_announcement_recipients r
  where r.announcement_id = saved.id
    and r.museum_id = mid;

  perform public.write_institutional_announcement_audit(
    mid,
    saved.id,
    'publish',
    null,
    jsonb_build_object(
      'id', saved.id,
      'title', saved.title,
      'body', saved.body,
      'status', saved.status,
      'published_by', saved.published_by,
      'published_at', saved.published_at,
      'recipient_count', recipient_count
    )
  );

  return saved;
end;
$function$;

CREATE OR REPLACE FUNCTION public.write_institutional_announcement_audit(p_museum_id uuid, p_announcement_id uuid, p_action text, p_old jsonb, p_new jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is null then
    raise exception 'UNAUTHORIZED' using errcode = '42501';
  end if;
  if p_museum_id is null or p_museum_id <> public.current_user_museum_id() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_action not in ('publish', 'archive', 'read') then
    raise exception 'INVALID_AUDIT_ACTION' using errcode = '22000';
  end if;

  insert into public.audit_logs(museum_id, actor_user_id, action, table_name, record_id, old_value, new_value)
  values (p_museum_id, auth.uid(), upper(p_action), 'institutional_announcements', p_announcement_id, p_old, p_new);
end;
$function$;
