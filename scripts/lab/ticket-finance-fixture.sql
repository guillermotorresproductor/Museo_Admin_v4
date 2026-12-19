-- Disposable integration fixture. Uses observed original finance functions, not a second accounting engine.
BEGIN;
DO $$ BEGIN IF current_database()<>'account_incremental_synthetic' OR to_regclass('public.account_test_configure') IS NULL OR to_regclass('public.finance_movements') IS NOT NULL THEN RAISE EXCEPTION 'REFUSE_NON_SYNTHETIC_DATABASE'; END IF; END $$;
CREATE SCHEMA ticket_lab;
REVOKE ALL ON SCHEMA ticket_lab FROM PUBLIC,anon,authenticated;
-- Original reduced account fixture uses bigint audit ID; finance RPC uses uuid. Recreate only the fictitious table inside rollback.
ALTER TABLE public.audit_logs RENAME TO account_audit_fixture;
CREATE TABLE public.audit_logs(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),museum_id uuid,user_id uuid,action text,table_name text,record_id uuid,old_value jsonb,new_value jsonb);
CREATE TABLE public.finance_budget_lines(id uuid PRIMARY KEY,museum_id uuid NOT NULL REFERENCES public.museums(id),record_type text NOT NULL,name text NOT NULL);
CREATE TABLE public.finance_movements(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),museum_id uuid NOT NULL REFERENCES public.museums(id),budget_line_id uuid NOT NULL REFERENCES public.finance_budget_lines(id),occurred_on date NOT NULL,amount numeric(14,2) NOT NULL CHECK(amount>0),description text NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),idempotency_key uuid NOT NULL,voided_at timestamptz,voided_by uuid,void_reason text,CONSTRAINT finance_movements_museum_idempotency_key UNIQUE(museum_id,idempotency_key)
);
ALTER TABLE public.finance_budget_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_movements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.finance_budget_lines,public.finance_movements FROM PUBLIC,anon,authenticated;
CREATE TABLE ticket_lab.finance_grants(user_id uuid PRIMARY KEY REFERENCES public.profiles(id),can_review boolean NOT NULL,can_post boolean NOT NULL);
INSERT INTO ticket_lab.finance_grants VALUES
('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true,true),
('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true,true),
('cccccccc-cccc-4ccc-8ccc-cccccccccccc',true,false);
ALTER TABLE ticket_lab.finance_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ticket_lab.finance_grants FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.has_permission(requested_permission text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT (requested_permission='system.configure' AND EXISTS(SELECT 1 FROM public.account_test_configure WHERE user_id=auth.uid()))
 OR EXISTS(SELECT 1 FROM ticket_lab.finance_grants WHERE user_id=auth.uid() AND ((requested_permission='finance.read' AND can_review) OR (requested_permission='finance.write' AND can_post)))
$$;
CREATE FUNCTION public.module_profile_allows(p_module text) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT p_module='administration' $$;
INSERT INTO public.finance_budget_lines VALUES
('40000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','income','Entradas Adultos'),
('40000000-0000-4000-8000-000000000002','11111111-1111-4111-8111-111111111111','income','Entradas Niños'),
('40000000-0000-4000-8000-000000000003','11111111-1111-4111-8111-111111111111','income','Alquiler de Tabletas'),
('40000000-0000-4000-8000-000000000004','22222222-2222-4222-8222-222222222222','income','Entradas Adultos');
