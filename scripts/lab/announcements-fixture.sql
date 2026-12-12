-- Lab only; execute after original account synthetic bootstrap, then observed staging functions.
BEGIN;
DO $$ BEGIN IF current_database()<>'account_incremental_synthetic' OR to_regclass('public.account_test_configure') IS NULL OR to_regclass('public.institutional_announcements') IS NOT NULL THEN RAISE EXCEPTION 'REFUSE_NON_SYNTHETIC_DATABASE'; END IF; END $$;
CREATE SCHEMA module_lab;
REVOKE ALL ON SCHEMA module_lab FROM PUBLIC,anon,authenticated;
CREATE TABLE module_lab.staff(user_id uuid PRIMARY KEY REFERENCES public.profiles(id), active boolean NOT NULL, publisher boolean NOT NULL);
INSERT INTO module_lab.staff VALUES
('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true,true),
('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true,true),
('cccccccc-cccc-4ccc-8ccc-cccccccccccc',true,false);
INSERT INTO public.profiles(id,museum_id) VALUES ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','11111111-1111-4111-8111-111111111111');
INSERT INTO module_lab.staff VALUES ('dddddddd-dddd-4ddd-8ddd-dddddddddddd',false,true);
ALTER TABLE public.profiles ADD COLUMN status text DEFAULT 'active', ADD COLUMN full_name text DEFAULT 'Synthetic staff', ADD COLUMN email text;
ALTER TABLE public.audit_logs ADD COLUMN actor_user_id uuid;
CREATE TABLE public.institutional_announcements(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),museum_id uuid NOT NULL REFERENCES public.museums(id),
 title text NOT NULL CHECK(length(btrim(title))>0),body text NOT NULL CHECK(length(btrim(body))>0),
 published_by uuid NOT NULL REFERENCES public.profiles(id),published_at timestamptz NOT NULL DEFAULT now(),
 status text NOT NULL DEFAULT 'published' CHECK(status IN ('published','archived')),
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.institutional_announcement_recipients(
 announcement_id uuid NOT NULL REFERENCES public.institutional_announcements(id) ON DELETE RESTRICT,
 museum_id uuid NOT NULL REFERENCES public.museums(id),recipient_user_id uuid NOT NULL REFERENCES public.profiles(id),
 notified_at timestamptz NOT NULL DEFAULT now(),read_at timestamptz,PRIMARY KEY(announcement_id,recipient_user_id)
);
CREATE TABLE public.employee_notifications(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),museum_id uuid NOT NULL,recipient_user_id uuid NOT NULL,
 title text,message text,category text,related_announcement_id uuid,created_at timestamptz,read_at timestamptz
);
-- The recipient FK uses profiles in this reduced fixture instead of auth.users. All identities are synthetic.
ALTER TABLE public.institutional_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institutional_announcement_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE module_lab.staff ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA module_lab FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.institutional_announcements,public.institutional_announcement_recipients,public.employee_notifications FROM PUBLIC,anon,authenticated;
-- Explicit test doubles for existing staging authorization dependencies, not a replacement permission engine.
CREATE OR REPLACE FUNCTION public.has_permission(requested_permission text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT (requested_permission='system.configure' AND EXISTS(SELECT 1 FROM public.account_test_configure WHERE user_id=auth.uid()))
 OR EXISTS(SELECT 1 FROM module_lab.staff WHERE user_id=auth.uid() AND active AND
 (requested_permission IN ('announcements.read','notifications.read.self') OR (requested_permission='announcements.publish' AND publisher)))
$$;
CREATE FUNCTION public.profile_has_nonactive_linked_employee(u uuid,m uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT EXISTS(SELECT 1 FROM module_lab.staff s JOIN public.profiles p ON p.id=s.user_id WHERE s.user_id=u AND p.museum_id=m AND NOT s.active)
$$;
CREATE FUNCTION public.profile_has_active_auth_linked_employee(u uuid,m uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT EXISTS(SELECT 1 FROM module_lab.staff s JOIN public.profiles p ON p.id=s.user_id WHERE s.user_id=u AND p.museum_id=m AND s.active)
$$;
CREATE FUNCTION public.profile_is_admin_or_executive(u uuid,m uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT EXISTS(SELECT 1 FROM module_lab.staff s JOIN public.profiles p ON p.id=s.user_id WHERE s.user_id=u AND p.museum_id=m AND s.active AND s.publisher)
$$;
CREATE FUNCTION public.is_admin_or_executive_profile() RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT public.profile_is_admin_or_executive(auth.uid(),public.current_user_museum_id())
$$;
-- SQL bodies recovered from staging follow this fixture.
