-- Attendance defaults to Present. Days with no record up to today count as paid (Present).
-- Applied to the live project.
create or replace function public.salary_summary(p_token text, p_month date) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; r json; v_start date := date_trunc('month', p_month)::date; v_end date := (date_trunc('month', p_month) + interval '1 month - 1 day')::date; v_days int := extract(day from v_end)::int;
  v_today date := (now() at time zone 'Asia/Kolkata')::date; v_elapsed int;
begin
  u := public._session(p_token);
  if u.role <> 'admin' then raise exception 'forbidden' using errcode = '42501'; end if;
  v_elapsed := greatest(0, least(v_end, v_today) - v_start + 1);
  select coalesce(json_agg(x order by x.display_name), '[]'::json) into r from (
    select s.id as staff_id, s.display_name, s.role, cur.monthly_salary, cur.effective_from,
           coalesce(sum(case a.status when 'Present' then 1 when 'Holiday' then 1 when 'Week off' then 1 when 'Leave' then 1 when 'Half day' then 0.5 else 0 end), 0)
             + greatest(v_elapsed - count(a.id), 0) as payable_days,
           count(a.id) filter (where a.status = 'Absent') as absent_days,
           count(a.id) filter (where a.status = 'Leave') as leave_days,
           greatest(v_elapsed - count(a.id), 0) as default_present_days
      from public.admin_users s
      left join lateral (select r2.monthly_salary, r2.effective_from from public.salary_revisions r2
                          where r2.staff_id = s.id and r2.effective_from <= v_end order by r2.effective_from desc limit 1) cur on true
      left join public.attendance a on a.staff_id = s.id and a.work_date between v_start and v_end
     where s.active
     group by s.id, s.display_name, s.role, cur.monthly_salary, cur.effective_from) x;
  return r;
end $$;
