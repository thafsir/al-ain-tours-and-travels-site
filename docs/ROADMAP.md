# Staff, roles and HR roadmap

## Built
- Staff accounts with roles: **admin**, **manager**, **staff** (`admin_users`: display name, role, manager, active, phone).
- Admin creates staff, sets role and who each person reports to, deactivates accounts, resets passwords.
- Enquiries: marking one as read asks for the action taken; it is stored in `enquiry_actions` with the staff member's name. Only admins see who handled what.
- `audit_log` records sign-ins, enquiry handling, WU customer add/edit/delete and staff changes. Admins read it on the Activity page.
- Sessions: server-side idle expiry (20 min), 8 hour maximum, warning before sign-out, dedicated "session ended" page.

## Planned (not built yet)
Attendance, leave and salary reuse the same accounts and the manager-to-staff link.

```sql
-- sketch only, not applied
create table attendance (id uuid primary key default gen_random_uuid(), staff_id uuid references admin_users(id),
  work_date date not null, check_in timestamptz, check_out timestamptz, status text, note text, unique (staff_id, work_date));
create table leave_requests (id uuid primary key default gen_random_uuid(), staff_id uuid references admin_users(id),
  from_date date, to_date date, reason text, status text default 'Pending', decided_by uuid references admin_users(id));
create table salary_profiles (staff_id uuid primary key references admin_users(id), monthly_salary numeric(12,2), effective_from date);
create table payslips (id uuid primary key default gen_random_uuid(), staff_id uuid references admin_users(id),
  month date, gross numeric(12,2), deductions numeric(12,2), net numeric(12,2), paid_on date);
```

Proposed access rules: staff see only their own attendance and payslips; managers see and approve their own team's attendance and leave; only admins see salary details for everyone.
