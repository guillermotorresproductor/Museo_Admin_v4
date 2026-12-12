-- Minimal actual-reader fixture. Only finance and collection resources exercised.
ALTER TABLE public.profiles ADD COLUMN status text NOT NULL DEFAULT 'active';
ALTER TABLE public.employees ADD COLUMN profile_id uuid REFERENCES public.profiles(id),ADD COLUMN access_profile text;
CREATE FUNCTION public.current_support_context() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT NULL::jsonb $$;
CREATE FUNCTION public.module_profile_allows(module_code text) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT module_code IN ('administration','collections') $$;
CREATE OR REPLACE FUNCTION public.has_permission(requested_permission text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT (requested_permission='system.configure' AND EXISTS(SELECT 1 FROM public.account_test_configure WHERE user_id=auth.uid()))
 OR (requested_permission IN ('finance.read','collections.read') AND EXISTS(SELECT 1 FROM public.employees e WHERE e.profile_id=auth.uid() AND e.status='activo'))
$$;
CREATE SCHEMA instituva_ai_internal;
CREATE ROLE instituva_ai_reader NOLOGIN NOINHERIT;
-- Local Supabase postgres is not a superuser. Temporary ownership setup only.
GRANT instituva_ai_reader TO postgres;
GRANT CREATE ON SCHEMA public TO instituva_ai_reader;
CREATE TABLE instituva_ai_internal.resources(table_name text PRIMARY KEY,permission_code text,module_code text,sensitive boolean,allowed_columns text[]);
INSERT INTO instituva_ai_internal.resources VALUES ('finance_records','finance.read','administration',true,ARRAY['id','record_type','category','concept','month','year','amount']),('collection_items','collections.read','collections',true,ARRAY['id','accession_number','title','category','location','condition','status']);
CREATE TABLE public.finance_records(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),museum_id uuid REFERENCES public.museums(id),record_type text,category text,concept text,month text,year integer,amount numeric);
CREATE TABLE public.collection_items(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),museum_id uuid REFERENCES public.museums(id),accession_number text,title text,category text,location text,condition text,status text);
INSERT INTO public.finance_records(museum_id,concept,amount) VALUES ('11111111-1111-4111-8111-111111111111','Synthetic A finance',10),('22222222-2222-4222-8222-222222222222','Synthetic B finance',20);
INSERT INTO public.collection_items(museum_id,title) VALUES ('11111111-1111-4111-8111-111111111111','Synthetic A collection'),('22222222-2222-4222-8222-222222222222','Synthetic B collection');
ALTER TABLE public.finance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE instituva_ai_internal.resources ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.finance_records,public.collection_items,instituva_ai_internal.resources FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA public,auth,instituva_ai_internal TO instituva_ai_reader;
GRANT SELECT(id,museum_id,profile_id,status,access_profile) ON public.employees TO instituva_ai_reader;
GRANT SELECT(id,museum_id,status) ON public.profiles TO instituva_ai_reader;
GRANT SELECT ON instituva_ai_internal.resources TO instituva_ai_reader;
GRANT SELECT(id,museum_id,record_type,category,concept,month,year,amount) ON public.finance_records TO instituva_ai_reader;
GRANT SELECT(id,museum_id,accession_number,title,category,location,condition,status) ON public.collection_items TO instituva_ai_reader;
CREATE POLICY lab_reader_resources ON instituva_ai_internal.resources FOR SELECT TO instituva_ai_reader USING(true);
CREATE POLICY lab_reader_finance ON public.finance_records FOR SELECT TO instituva_ai_reader USING(museum_id=public.current_user_museum_id());
CREATE POLICY lab_reader_collections ON public.collection_items FOR SELECT TO instituva_ai_reader USING(museum_id=public.current_user_museum_id());
-- Preserve fixture identities without granting access to any private real table.
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY lab_ai_employee ON public.employees FOR SELECT TO instituva_ai_reader USING(museum_id=public.current_user_museum_id());
CREATE POLICY lab_ai_profile ON public.profiles FOR SELECT TO instituva_ai_reader USING(id=auth.uid());
