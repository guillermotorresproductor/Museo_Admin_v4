-- Production permission compatibility: internal AI catalog only.
-- Does not grant permissions to users or change operational tables.
UPDATE instituva_ai_internal.resources
SET permission_code='attendance.history.read'
WHERE table_name IN ('attendance_schedule_rules','attendance_schedule_exceptions',
                     'employee_shifts','employee_time_entries','employee_leave_requests')
  AND permission_code='time.read.all';
