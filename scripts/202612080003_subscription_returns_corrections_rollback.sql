-- Refuses to restore the behavior corrected by 202612080003.
-- Restoring it would again give legacy_access to museums created later
-- and would again let a technical permission authorize disposition of a work.
-- 001 and 002 still have their own rollbacks. Do not run those while 003 is applied:
-- the corrected functions depend on objects those scripts would drop.
begin;

do $refuse_003_rollback$
begin
  raise exception 'ROLLBACK_REFUSED_GOVERNANCE_CORRECTION'
    using errcode = 'P0001',
          hint = '202612080003 stays in force. It does not restore legacy_access for new museums or a technical disposition of works.';
end
$refuse_003_rollback$;

commit;
