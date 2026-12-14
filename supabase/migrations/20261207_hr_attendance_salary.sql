-- Attendance (daily marks) and salary revisions. Applied to the live project.
create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.admin_users(id) on delete cascade,
  work_date date not null,
  status text not null,
  note text,
  marked_by uuid references public.admin_users(id) on delete set null,
  marked_at timestamptz not null default now(),
  constraint attendance_status_valid check (status in ('Present','Half day','Absent','Leave','Holiday','Week off')),
  constraint attendance_note_len check (note is null or char_length(note) <= 200),
  unique (staff_id, work_date)
);
create index attendance_date_idx on public.attendance (work_date);

create table public.salary_revisions (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.admin_users(id) on delete cascade,
  monthly_salary numeric(12,2) not null,
  effective_from date not null,
  reason text,
  set_by uuid references public.admin_users(id) on delete set null,
  set_by_name text,
  created_at timestamptz not null default now(),
  constraint salary_amount_valid check (monthly_salary >= 0 and monthly_salary < 100000000),
  constraint salary_reason_len check (reason is null or char_length(reason) <= 300),
  unique (staff_id, effective_from)
);

alter table public.attendance enable row level security;
alter table public.salary_revisions enable row level security;
revoke all on table public.attendance, public.salary_revisions from anon, authenticated;

create or replace function public._can_see_staff(u public.admin_users, p_staff uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select u.role = 'admin'
      or (u.role = 'manager' and exists (select 1 from public.admin_users s where s.id = p_staff and s.manager_id = u.id))
      or u.id = p_staff;
$$;

create or replace function public.hr_people(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; r json;
begin
  u := public._session(p_token);
  select coalesce(json_agg(x order by x.display_name), '[]'::json) into r from (
    select s.id, s.display_name, s.role, s.manager_id, m.display_name as manager_name, s.active
      from public.admin_users s left join public.admin_users m on m.id = s.manager_id
     where s.active and public._can_see_staff(u, s.id)) x;
  return r;
end $$;

create or replace function public.attendance_month(p_token text, p_month date) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; r json; v_start date := date_trunc('month', p_month)::date; v_end date := (date_trunc('month', p_month) + interval '1 month - 1 day')::date;
begin
  u := public._session(p_token);
  select coalesce(json_agg(x), '[]'::json) into r from (
    select a.staff_id, a.work_date, a.status, a.note from public.attendance a
     where a.work_date between v_start and v_end and public._can_see_staff(u, a.staff_id)) x;
  return r;
end $$;

create or replace function public.attendance_mark(p_token text, p_date date, p_items jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; it jsonb; t public.admin_users; n int := 0; v_status text;
begin
  u := public._session(p_token);
  if u.role = 'staff' then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_date > (now() at time zone 'Asia/Kolkata')::date then raise exception 'future_date'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    select * into t from public.admin_users where id = (it->>'staff_id')::uuid;
    if not found or not public._can_see_staff(u, t.id) or t.id = u.id then raise exception 'forbidden' using errcode = '42501'; end if;
    v_status := it->>'status';
    if v_status not in ('Present','Half day','Absent','Leave','Holiday','Week off') then raise exception 'invalid_status'; end if;
    insert into public.attendance (staff_id, work_date, status, note, marked_by)
      values (t.id, p_date, v_status, left(nullif(btrim(it->>'note'), ''), 200), u.id)
      on conflict (staff_id, work_date) do update set status = excluded.status, note = excluded.note, marked_by = excluded.marked_by, marked_at = now();
    n := n + 1;
  end loop;
  perform public._audit(u.id, u.display_name, 'attendance_marked', 'attendance', p_date::text, 'Marked ' || n || ' staff for ' || p_date);
  return json_build_object('ok', true, 'count', n);
end $$;

create or replace function public.salary_summary(p_token text, p_month date) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; r json; v_start date := date_trunc('month', p_month)::date; v_end date := (date_trunc('month', p_month) + interval '1 month - 1 day')::date; v_days int := extract(day from v_end)::int;
begin
  u := public._session(p_token);
  if u.role <> 'admin' then raise exception 'forbidden' using errcode = '42501'; end if;
  select coalesce(json_agg(x order by x.display_name), '[]'::json) into r from (
    select s.id as staff_id, s.display_name, s.role, cur.monthly_salary, cur.effective_from,
           coalesce(sum(case a.status when 'Present' then 1 when 'Holiday' then 1 when 'Week off' then 1 when 'Leave' then 1 when 'Half day' then 0.5 else 0 end), 0) as payable_days,
           count(a.id) filter (where a.status = 'Absent') as absent_days,
           count(a.id) filter (where a.status = 'Leave') as leave_days,
           v_days - count(a.id) as unmarked_days
      from public.admin_users s
      left join lateral (select r2.monthly_salary, r2.effective_from from public.salary_revisions r2
                          where r2.staff_id = s.id and r2.effective_from <= v_end order by r2.effective_from desc limit 1) cur on true
      left join public.attendance a on a.staff_id = s.id and a.work_date between v_start and v_end
     where s.active
     group by s.id, s.display_name, s.role, cur.monthly_salary, cur.effective_from) x;
  return r;
end $$;

create or replace function public.salary_revise(p_token text, p_staff uuid, p_amount numeric, p_effective date, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; t public.admin_users;
begin
  u := public._session(p_token);
  if u.role <> 'admin' then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into t from public.admin_users where id = p_staff;
  if not found then raise exception 'not_found'; end if;
  if p_amount is null or p_amount < 0 then raise exception 'invalid_amount'; end if;
  if p_effective is null then raise exception 'invalid_date'; end if;
  insert into public.salary_revisions (staff_id, monthly_salary, effective_from, reason, set_by, set_by_name)
    values (t.id, p_amount, p_effective, left(nullif(btrim(p_reason), ''), 300), u.id, u.display_name)
    on conflict (staff_id, effective_from) do update set monthly_salary = excluded.monthly_salary, reason = excluded.reason, set_by = excluded.set_by, set_by_name = excluded.set_by_name, created_at = now();
  perform public._audit(u.id, u.display_name, 'salary_revised', 'salary', t.id::text, 'Set ' || t.display_name || ' to ' || p_amount || ' from ' || p_effective);
  return json_build_object('ok', true);
end $$;

create or replace function public.salary_history(p_token text, p_staff uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; r json;
begin
  u := public._session(p_token);
  if u.role <> 'admin' then raise exception 'forbidden' using errcode = '42501'; end if;
  select coalesce(json_agg(x order by x.effective_from desc), '[]'::json) into r from (
    select monthly_salary, effective_from, reason, set_by_name, created_at from public.salary_revisions where staff_id = p_staff) x;
  return r;
end $$;

revoke all on function public._can_see_staff(public.admin_users, uuid), public.hr_people(text), public.attendance_month(text, date),
  public.attendance_mark(text, date, jsonb), public.salary_summary(text, date), public.salary_revise(text, uuid, numeric, date, text),
  public.salary_history(text, uuid) from public, anon, authenticated;
grant execute on function public.hr_people(text), public.attendance_month(text, date), public.attendance_mark(text, date, jsonb),
  public.salary_summary(text, date), public.salary_revise(text, uuid, numeric, date, text), public.salary_history(text, uuid) to anon;
