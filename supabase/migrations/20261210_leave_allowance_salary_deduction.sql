-- Paid leave allowance per person per month. Leave beyond the allowance is deducted from salary.
-- Leave 1 day, Absent 1 day, Half day 0.5 day. Applied to the live project.
alter table public.admin_users add column if not exists paid_leave_quota numeric(4,1) not null default 0;
alter table public.admin_users add constraint admin_users_quota_valid check (paid_leave_quota >= 0 and paid_leave_quota <= 31 and (paid_leave_quota * 2) = floor(paid_leave_quota * 2));

create or replace function public._leave_used(p_staff uuid, p_month date) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(sum(case a.status when 'Leave' then 1 when 'Absent' then 1 when 'Half day' then 0.5 else 0 end), 0)
    from public.attendance a
   where a.staff_id = p_staff
     and a.work_date between date_trunc('month', p_month)::date and (date_trunc('month', p_month) + interval '1 month - 1 day')::date;
$$;

create or replace function public.leave_balance(p_token text, p_month date) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; r json;
begin
  u := public._session(p_token);
  select coalesce(json_agg(x order by x.display_name), '[]'::json) into r from (
    select s.id as staff_id, s.display_name, s.role, s.paid_leave_quota as quota, l.used,
           greatest(s.paid_leave_quota - l.used, 0) as left_units, greatest(l.used - s.paid_leave_quota, 0) as over_units
      from public.admin_users s
      cross join lateral (select public._leave_used(s.id, p_month) as used) l
     where s.active and public._can_see_staff(u, s.id)) x;
  return r;
end $$;

create or replace function public.leave_quota_set(p_token text, p_staff uuid, p_quota numeric) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; t public.admin_users;
begin
  u := public._session(p_token);
  if u.role <> 'admin' then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_quota is null or p_quota < 0 or p_quota > 31 or (p_quota * 2) <> floor(p_quota * 2) then raise exception 'invalid_quota'; end if;
  update public.admin_users set paid_leave_quota = p_quota where id = p_staff returning * into t;
  if not found then raise exception 'not_found'; end if;
  perform public._audit(u.id, u.display_name, 'leave_quota_set', 'staff', t.id::text, 'Paid leave for ' || t.display_name || ' set to ' || p_quota || ' per month');
  return json_build_object('ok', true);
end $$;

create or replace function public.salary_summary(p_token text, p_month date) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; r json; v_start date := date_trunc('month', p_month)::date; v_end date := (date_trunc('month', p_month) + interval '1 month - 1 day')::date; v_days int := extract(day from v_end)::int;
begin
  u := public._session(p_token);
  if u.role <> 'admin' then raise exception 'forbidden' using errcode = '42501'; end if;
  select coalesce(json_agg(x order by x.display_name), '[]'::json) into r from (
    select s.id as staff_id, s.display_name, s.role, cur.monthly_salary, cur.effective_from,
           s.paid_leave_quota as quota, l.used, e.over_units, v_days as days_in_month,
           d.deduction, coalesce(cur.monthly_salary, 0) - d.deduction as net_pay
      from public.admin_users s
      left join lateral (select r2.monthly_salary, r2.effective_from from public.salary_revisions r2
                          where r2.staff_id = s.id and r2.effective_from <= v_end order by r2.effective_from desc limit 1) cur on true
      cross join lateral (select public._leave_used(s.id, p_month) as used) l
      cross join lateral (select greatest(l.used - s.paid_leave_quota, 0) as over_units) e
      cross join lateral (select least(coalesce(cur.monthly_salary, 0), round(coalesce(cur.monthly_salary, 0) * e.over_units / v_days, 2)) as deduction) d
     where s.active) x;
  return r;
end $$;

revoke all on function public._leave_used(uuid, date), public.leave_balance(text, date), public.leave_quota_set(text, uuid, numeric), public.salary_summary(text, date) from public, anon, authenticated;
grant execute on function public.leave_balance(text, date), public.leave_quota_set(text, uuid, numeric), public.salary_summary(text, date) to anon;
