-- Pay settings (cycle, pay window, Karnataka-style structure), payslips and pay run.
-- Applied to the live project. Do not run again.
create table if not exists public.payroll_settings (id int primary key default 1 check (id = 1), settings jsonb not null);
insert into public.payroll_settings (id, settings) values (1, '{"cycle_day":25,"open_day":25,"close_day":30,"basic_pct":50,"da_pct":10,"hra_pct":20,"nps_pct":10,"pt_nil_upto":15000,"pt_mid_upto":20000,"pt_mid":150,"pt_high":200}'::jsonb) on conflict (id) do nothing;

create table if not exists public.payslips (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.admin_users(id) on delete cascade,
  cycle_end date not null, period_start date not null, period_end date not null,
  net_pay numeric(12,2) not null, snapshot jsonb not null,
  paid_at timestamptz not null default now(),
  paid_by uuid references public.admin_users(id) on delete set null, paid_by_name text,
  unique (staff_id, cycle_end));
alter table public.payroll_settings enable row level security;
alter table public.payslips enable row level security;
revoke all on table public.payroll_settings, public.payslips from anon, authenticated;

create or replace function public._cfg() returns jsonb language sql stable security definer set search_path = public as $$
  select settings from public.payroll_settings where id = 1;
$$;

create or replace function public._cycle_end(p_month date) returns date language plpgsql stable security definer set search_path = public as $$
declare ms date := date_trunc('month', p_month)::date; dim int := extract(day from (ms + interval '1 month - 1 day'))::int;
begin
  return ms + (least((public._cfg()->>'cycle_day')::int, dim) - 1);
end $$;

create or replace function public._window_open(p_cycle_end date) returns boolean language plpgsql stable security definer set search_path = public as $$
declare cfg jsonb := public._cfg(); ms date := date_trunc('month', p_cycle_end)::date; dim int := extract(day from (ms + interval '1 month - 1 day'))::int;
  o date; c date; t date := (now() at time zone 'Asia/Kolkata')::date;
begin
  o := ms + (least((cfg->>'open_day')::int, dim) - 1);
  c := ms + (least((cfg->>'close_day')::int, dim) - 1);
  return t between o and c;
end $$;

create or replace function public._calc(p_staff uuid, p_cycle_end date) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare cfg jsonb := public._cfg(); ps date := (p_cycle_end - interval '1 month')::date + 1; pe date := p_cycle_end; days int := pe - ps + 1;
  gross numeric; rev_from date; quota numeric; used numeric; over numeric; ded numeric; earned numeric;
  basic numeric; da numeric; hra numeric; special numeric; nps numeric; pt numeric; net numeric;
begin
  select monthly_salary, effective_from into gross, rev_from from public.salary_revisions
   where staff_id = p_staff and effective_from <= pe order by effective_from desc limit 1;
  if gross is null then return null; end if;
  select paid_leave_quota into quota from public.admin_users where id = p_staff;
  select coalesce(sum(case a.status when 'Leave' then 1 when 'Absent' then 1 when 'Half day' then 0.5 else 0 end), 0) into used
    from public.attendance a where a.staff_id = p_staff and a.work_date between ps and pe;
  over := greatest(used - quota, 0);
  ded := round(gross * over / days, 2);
  earned := gross - ded;
  basic := round(earned * (cfg->>'basic_pct')::numeric / 100, 2);
  da := round(earned * (cfg->>'da_pct')::numeric / 100, 2);
  hra := round(earned * (cfg->>'hra_pct')::numeric / 100, 2);
  special := earned - basic - da - hra;
  nps := round((basic + da) * (cfg->>'nps_pct')::numeric / 100, 2);
  pt := case when earned <= (cfg->>'pt_nil_upto')::numeric then 0 when earned <= (cfg->>'pt_mid_upto')::numeric then (cfg->>'pt_mid')::numeric else (cfg->>'pt_high')::numeric end;
  net := earned - nps - pt;
  return jsonb_build_object('gross', gross, 'revision_from', rev_from, 'period_start', ps, 'period_end', pe, 'days', days,
    'quota', quota, 'used', used, 'over', over, 'leave_deduction', ded, 'earned', earned,
    'basic', basic, 'da', da, 'hra', hra, 'special', special, 'nps', nps, 'pt', pt, 'net', net);
end $$;

create or replace function public.payroll_settings_get(p_token text) returns json language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; begin u := public._session(p_token); return public._cfg(); end $$;

create or replace function public.payroll_settings_set(p_token text, p_cfg jsonb) returns json language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; cur jsonb; k text;
begin
  u := public._session(p_token);
  if u.role <> 'admin' then raise exception 'forbidden' using errcode = '42501'; end if;
  cur := public._cfg();
  for k in select jsonb_object_keys(p_cfg) loop
    if k not in ('cycle_day','open_day','close_day','basic_pct','da_pct','hra_pct','nps_pct','pt_nil_upto','pt_mid_upto','pt_mid','pt_high') then raise exception 'invalid_setting'; end if;
  end loop;
  cur := cur || p_cfg;
  if (cur->>'cycle_day')::int not between 1 and 28 or (cur->>'open_day')::int not between 1 and 31 or (cur->>'close_day')::int not between 1 and 31
     or (cur->>'open_day')::int > (cur->>'close_day')::int then raise exception 'invalid_window'; end if;
  if (cur->>'basic_pct')::numeric + (cur->>'da_pct')::numeric + (cur->>'hra_pct')::numeric > 100 then raise exception 'invalid_split'; end if;
  update public.payroll_settings set settings = cur where id = 1;
  perform public._audit(u.id, u.display_name, 'payroll_settings', 'payroll', null, 'Pay window and structure updated');
  return cur;
end $$;

create or replace function public.payroll_preview(p_token text, p_month date) returns json language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; ce date; r json;
begin
  u := public._session(p_token);
  if u.role <> 'admin' then raise exception 'forbidden' using errcode = '42501'; end if;
  ce := public._cycle_end(p_month);
  select coalesce(json_agg(json_build_object('staff_id', s.id, 'display_name', s.display_name, 'role', s.role,
           'calc', public._calc(s.id, ce), 'paid', p.id is not null, 'paid_at', p.paid_at, 'net_pay', p.net_pay) order by s.display_name), '[]'::json) into r
    from public.admin_users s left join public.payslips p on p.staff_id = s.id and p.cycle_end = ce where s.active;
  return json_build_object('cycle_end', ce, 'period_start', (ce - interval '1 month')::date + 1, 'period_end', ce,
    'window_open', public._window_open(ce), 'rows', r);
end $$;

create or replace function public.payroll_pay(p_token text, p_staff uuid, p_month date) returns json language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; t public.admin_users; ce date; c jsonb; v_id uuid;
begin
  u := public._session(p_token);
  if u.role <> 'admin' then raise exception 'forbidden' using errcode = '42501'; end if;
  ce := public._cycle_end(p_month);
  if not public._window_open(ce) then raise exception 'window_closed'; end if;
  select * into t from public.admin_users where id = p_staff;
  if not found then raise exception 'not_found'; end if;
  if exists (select 1 from public.payslips where staff_id = p_staff and cycle_end = ce) then raise exception 'already_paid'; end if;
  c := public._calc(p_staff, ce);
  if c is null then raise exception 'salary_not_set'; end if;
  insert into public.payslips (staff_id, cycle_end, period_start, period_end, net_pay, snapshot, paid_by, paid_by_name)
    values (p_staff, ce, (c->>'period_start')::date, (c->>'period_end')::date, (c->>'net')::numeric,
            c || jsonb_build_object('name', t.display_name, 'role', t.role, 'cfg', public._cfg(), 'cycle_end', ce), u.id, u.display_name)
    returning id into v_id;
  perform public._audit(u.id, u.display_name, 'payslip_paid', 'payroll', t.id::text, 'Paid ' || t.display_name || ' net ' || (c->>'net') || ' for cycle ending ' || ce);
  return json_build_object('ok', true, 'id', v_id, 'net', c->>'net');
end $$;

create or replace function public.payslip_history(p_token text) returns json language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; r json;
begin
  u := public._session(p_token);
  select coalesce(json_agg(x order by x.cycle_end desc, x.display_name), '[]'::json) into r from (
    select p.id, p.staff_id, s.display_name, s.role, p.cycle_end, p.period_start, p.period_end, p.net_pay, p.paid_at, p.paid_by_name, p.snapshot
      from public.payslips p join public.admin_users s on s.id = p.staff_id
     where public._can_see_staff(u, p.staff_id)
     order by p.cycle_end desc limit 300) x;
  return r;
end $$;

revoke all on function public._cfg(), public._cycle_end(date), public._window_open(date), public._calc(uuid, date),
  public.payroll_settings_get(text), public.payroll_settings_set(text, jsonb), public.payroll_preview(text, date),
  public.payroll_pay(text, uuid, date), public.payslip_history(text) from public, anon, authenticated;
grant execute on function public.payroll_settings_get(text), public.payroll_settings_set(text, jsonb), public.payroll_preview(text, date),
  public.payroll_pay(text, uuid, date), public.payslip_history(text) to anon;
