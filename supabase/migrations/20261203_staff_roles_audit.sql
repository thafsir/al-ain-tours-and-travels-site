-- Staff accounts with roles (admin / manager / staff), enquiry action log, audit log, sliding idle sessions.

-- 1. Staff accounts (re-uses admin_users)
alter table public.admin_users
  add column if not exists display_name text,
  add column if not exists role text not null default 'staff',
  add column if not exists manager_id uuid references public.admin_users(id) on delete set null,
  add column if not exists active boolean not null default true,
  add column if not exists phone text,
  add column if not exists created_by uuid references public.admin_users(id) on delete set null;
update public.admin_users set display_name = 'Al-Ain', role = 'admin'
 where lower(username) = 'alaincommunication@gmail.com' and display_name is null;
update public.admin_users set display_name = split_part(username, '@', 1) where display_name is null;
alter table public.admin_users alter column display_name set not null;
alter table public.admin_users add constraint admin_users_role_valid check (role in ('admin', 'manager', 'staff'));
alter table public.admin_users add constraint admin_users_name_len check (char_length(display_name) between 2 and 60);
alter table public.admin_users add constraint admin_users_manager_not_self check (manager_id is null or manager_id <> id);

alter table public.admin_sessions add column if not exists last_seen timestamptz not null default now();

-- 2. Who handled an enquiry
alter table public.customer_enquiries
  add column if not exists read_by uuid references public.admin_users(id) on delete set null,
  add column if not exists read_at timestamptz;
revoke insert on table public.customer_enquiries from anon;
grant insert (full_name, phone_number, email, service_required, travel_from, travel_to, travel_date, passengers, message, status)
  on table public.customer_enquiries to anon;

create table public.enquiry_actions (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.customer_enquiries(id) on delete cascade,
  staff_id uuid references public.admin_users(id) on delete set null,
  staff_name text not null,
  action text not null,
  note text,
  created_at timestamptz not null default now(),
  constraint enquiry_actions_action_valid check (action in ('Called customer', 'Sent WhatsApp message', 'Replied by email',
    'Booking completed', 'Quote shared', 'Customer not reachable', 'No action needed', 'Other')),
  constraint enquiry_actions_note_len check (note is null or char_length(note) <= 500)
);
create index enquiry_actions_enquiry_idx on public.enquiry_actions (enquiry_id);

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.admin_users(id) on delete set null,
  actor_name text not null,
  action text not null,
  entity text not null,
  entity_ref text,
  detail text,
  created_at timestamptz not null default now()
);
create index audit_log_created_idx on public.audit_log (created_at desc);

alter table public.enquiry_actions enable row level security;
alter table public.audit_log enable row level security;
revoke all on table public.enquiry_actions, public.audit_log from anon, authenticated;

-- 3. Session + audit helpers (internal, not callable from the website)
create or replace function public._session(p_token text) returns public.admin_users
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; v_hash text := encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
begin
  select au.* into u from public.admin_sessions s join public.admin_users au on au.id = s.admin_id
   where s.token_hash = v_hash and s.expires_at > now() and s.last_seen > now() - interval '20 minutes' and au.active;
  if not found then raise exception 'unauthorized' using errcode = '28000'; end if;
  update public.admin_sessions set last_seen = now() where token_hash = v_hash;
  return u;
end $$;

create or replace function public._admin_check(p_token text) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users;
begin u := public._session(p_token); return u.id; end $$;

create or replace function public._audit(p_actor uuid, p_name text, p_action text, p_entity text, p_ref text, p_detail text) returns void
language sql security definer set search_path = public as $$
  insert into public.audit_log (actor_id, actor_name, action, entity, entity_ref, detail)
  values (p_actor, p_name, p_action, p_entity, p_ref, left(p_detail, 500));
$$;

-- 4. Login / verify / logout
create or replace function public.admin_login(p_username text, p_password text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; v_token text; v_exp timestamptz := now() + interval '8 hours';
begin
  select * into u from public.admin_users where lower(username) = lower(btrim(coalesce(p_username, ''))) for update;
  if not found or not u.active then
    perform pg_sleep(0.4);
    return json_build_object('ok', false, 'error', 'invalid_credentials');
  end if;
  if u.locked_until is not null and u.locked_until > now() then
    return json_build_object('ok', false, 'error', 'locked');
  end if;
  if u.password_hash <> extensions.crypt(coalesce(p_password, ''), u.password_hash) then
    update public.admin_users set
      locked_until = case when failed_attempts + 1 >= 5 then now() + interval '15 minutes' else locked_until end,
      failed_attempts = case when failed_attempts + 1 >= 5 then 0 else failed_attempts + 1 end
    where id = u.id;
    return json_build_object('ok', false, 'error', 'invalid_credentials');
  end if;
  update public.admin_users set failed_attempts = 0, locked_until = null where id = u.id;
  delete from public.admin_sessions where expires_at < now() or last_seen < now() - interval '20 minutes';
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.admin_sessions (admin_id, token_hash, expires_at, last_seen)
    values (u.id, encode(extensions.digest(v_token, 'sha256'), 'hex'), v_exp, now());
  update public.customer_enquiries set status = 'Unread' where status = 'New';
  perform public._audit(u.id, u.display_name, 'login', 'session', null, 'Signed in');
  return json_build_object('ok', true, 'token', v_token, 'expires_at', v_exp, 'username', u.username, 'name', u.display_name, 'role', u.role);
end $$;

create or replace function public.admin_verify(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; v_hash text := encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
begin
  select au.* into u from public.admin_sessions s join public.admin_users au on au.id = s.admin_id
   where s.token_hash = v_hash and s.expires_at > now() and s.last_seen > now() - interval '20 minutes' and au.active;
  if not found then return json_build_object('ok', false); end if;
  update public.admin_sessions set last_seen = now() where token_hash = v_hash;
  return json_build_object('ok', true, 'username', u.username, 'name', u.display_name, 'role', u.role);
end $$;

create or replace function public.admin_logout(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; v_hash text := encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
begin
  select au.* into u from public.admin_sessions s join public.admin_users au on au.id = s.admin_id where s.token_hash = v_hash;
  if found then perform public._audit(u.id, u.display_name, 'logout', 'session', null, 'Signed out'); end if;
  delete from public.admin_sessions where token_hash = v_hash;
  return json_build_object('ok', true);
end $$;

-- 5. Enquiries: list (handler details visible to admins only) and mark-as-read with a logged action
drop function if exists public.admin_list_enquiries(text);
drop function if exists public.admin_set_enquiry_status(text, uuid, text);

create function public.admin_list_enquiries(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; r json;
begin
  u := public._session(p_token);
  update public.customer_enquiries set status = 'Unread' where status = 'New';
  select coalesce(json_agg(x order by x.created_at desc), '[]'::json) into r from (
    select e.id, e.full_name, e.phone_number, e.email, e.service_required, e.travel_from, e.travel_to, e.travel_date,
           e.passengers, e.message, e.status, e.created_at,
           case when u.role = 'admin' then e.read_at end as read_at,
           case when u.role = 'admin' then coalesce(ru.display_name, la.staff_name) end as handled_by,
           case when u.role = 'admin' then la.action end as action,
           case when u.role = 'admin' then la.note end as action_note
      from public.customer_enquiries e
      left join public.admin_users ru on ru.id = e.read_by
      left join lateral (select a.action, a.note, a.staff_name from public.enquiry_actions a
                          where a.enquiry_id = e.id order by a.created_at desc limit 1) la on true
     order by e.created_at desc limit 500) x;
  return r;
end $$;

create function public.enquiry_mark_read(p_token text, p_id uuid, p_action text, p_note text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; e public.customer_enquiries; v_note text := left(nullif(btrim(coalesce(p_note, '')), ''), 500);
begin
  u := public._session(p_token);
  if p_action is null or p_action not in ('Called customer', 'Sent WhatsApp message', 'Replied by email', 'Booking completed',
       'Quote shared', 'Customer not reachable', 'No action needed', 'Other') then raise exception 'invalid_action'; end if;
  select * into e from public.customer_enquiries where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  if e.status = 'Read' then raise exception 'already_read'; end if;
  update public.customer_enquiries set status = 'Read', read_by = u.id, read_at = now() where id = p_id;
  insert into public.enquiry_actions (enquiry_id, staff_id, staff_name, action, note) values (p_id, u.id, u.display_name, p_action, v_note);
  perform public._audit(u.id, u.display_name, 'enquiry_read', 'enquiry', p_id::text,
    'Enquiry from ' || e.full_name || ' (' || e.service_required || '): ' || p_action || coalesce(' - ' || v_note, ''));
  return json_build_object('id', p_id, 'status', 'Read',
    'read_at', case when u.role = 'admin' then now() end,
    'handled_by', case when u.role = 'admin' then u.display_name end,
    'action', case when u.role = 'admin' then p_action end,
    'action_note', case when u.role = 'admin' then v_note end);
end $$;

-- 6. Staff management (admin: everyone; manager: own team, read-only)
create function public.staff_list(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; r json;
begin
  u := public._session(p_token);
  if u.role not in ('admin', 'manager') then raise exception 'forbidden' using errcode = '42501'; end if;
  select coalesce(json_agg(x order by x.role_rank, x.display_name), '[]'::json) into r from (
    select s.id, s.username, s.display_name, s.role, s.manager_id, m.display_name as manager_name, s.active, s.phone, s.created_at,
           case s.role when 'admin' then 0 when 'manager' then 1 else 2 end as role_rank
      from public.admin_users s left join public.admin_users m on m.id = s.manager_id
     where u.role = 'admin' or s.manager_id = u.id) x;
  return r;
end $$;

create function public.staff_save(p_token text, p_id uuid, p_data jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  u public.admin_users; t public.admin_users;
  v_user text := lower(nullif(btrim(p_data->>'username'), ''));
  v_name text := nullif(btrim(p_data->>'display_name'), '');
  v_role text := coalesce(nullif(p_data->>'role', ''), 'staff');
  v_mgr uuid := nullif(p_data->>'manager_id', '')::uuid;
  v_active boolean := coalesce((p_data->>'active')::boolean, true);
  v_phone text := nullif(btrim(p_data->>'phone'), '');
  v_pw text := nullif(p_data->>'password', '');
begin
  u := public._session(p_token);
  if u.role <> 'admin' then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_role not in ('admin', 'manager', 'staff') then raise exception 'invalid_role'; end if;
  if v_user is null or char_length(v_user) < 3 or char_length(v_user) > 100 then raise exception 'invalid_username'; end if;
  if v_name is null or char_length(v_name) < 2 or char_length(v_name) > 60 then raise exception 'invalid_name'; end if;
  if v_phone is not null and v_phone !~ '^[0-9+()\s-]{7,20}$' then raise exception 'invalid_phone'; end if;
  if v_pw is not null and (char_length(v_pw) < 8 or v_pw !~ '[A-Za-z]' or v_pw !~ '[0-9]') then raise exception 'weak_password'; end if;
  if v_role = 'admin' then v_mgr := null; end if;
  if v_mgr is not null and not exists (select 1 from public.admin_users where id = v_mgr and role in ('admin', 'manager') and active) then
    raise exception 'invalid_manager';
  end if;
  if p_id is null then
    if v_pw is null then raise exception 'weak_password'; end if;
    insert into public.admin_users (username, password_hash, display_name, role, manager_id, active, phone, created_by)
      values (v_user, extensions.crypt(v_pw, extensions.gen_salt('bf', 10)), v_name, v_role, v_mgr, v_active, v_phone, u.id)
      returning * into t;
    perform public._audit(u.id, u.display_name, 'staff_created', 'staff', t.id::text, 'Created ' || t.display_name || ' (' || t.role || ')');
  else
    select * into t from public.admin_users where id = p_id for update;
    if not found then raise exception 'not_found'; end if;
    if v_mgr = p_id then raise exception 'invalid_manager'; end if;
    if t.role = 'admin' and (v_role <> 'admin' or not v_active)
       and not exists (select 1 from public.admin_users where role = 'admin' and active and id <> p_id) then
      raise exception 'last_admin';
    end if;
    update public.admin_users set username = v_user, display_name = v_name, role = v_role, manager_id = v_mgr, active = v_active, phone = v_phone,
        password_hash = case when v_pw is null then password_hash else extensions.crypt(v_pw, extensions.gen_salt('bf', 10)) end,
        failed_attempts = case when v_pw is null then failed_attempts else 0 end,
        locked_until = case when v_pw is null then locked_until else null end
      where id = p_id returning * into t;
    if v_role = 'staff' then update public.admin_users set manager_id = null where manager_id = p_id; end if;
    if not t.active or v_pw is not null then delete from public.admin_sessions where admin_id = p_id; end if;
    perform public._audit(u.id, u.display_name, 'staff_updated', 'staff', t.id::text,
      'Updated ' || t.display_name || ' (' || t.role || ', ' || case when t.active then 'active' else 'inactive' end || ')' || case when v_pw is null then '' else ', password reset' end);
  end if;
  return json_build_object('id', t.id, 'username', t.username, 'display_name', t.display_name, 'role', t.role, 'manager_id', t.manager_id, 'active', t.active, 'phone', t.phone);
end $$;

create function public.change_password(p_token text, p_old text, p_new text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; v_hash text := encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
begin
  u := public._session(p_token);
  if u.password_hash <> extensions.crypt(coalesce(p_old, ''), u.password_hash) then return json_build_object('ok', false, 'error', 'wrong_password'); end if;
  if p_new is null or char_length(p_new) < 8 or p_new !~ '[A-Za-z]' or p_new !~ '[0-9]' then return json_build_object('ok', false, 'error', 'weak_password'); end if;
  update public.admin_users set password_hash = extensions.crypt(p_new, extensions.gen_salt('bf', 10)) where id = u.id;
  delete from public.admin_sessions where admin_id = u.id and token_hash <> v_hash;
  perform public._audit(u.id, u.display_name, 'password_changed', 'staff', u.id::text, 'Changed own password');
  return json_build_object('ok', true);
end $$;

-- 7. WU customers: save (audited) and delete (admin only)
create or replace function public.wu_save(p_token text, p_id uuid, p_data jsonb) returns public.wu_customers
language plpgsql security definer set search_path = public, extensions as $$
declare
  u public.admin_users; r public.wu_customers;
  v_name text := nullif(btrim(p_data->>'name'), '');
  v_phone text := nullif(btrim(p_data->>'phone_number'), '');
  v_dob date := nullif(btrim(p_data->>'date_of_birth'), '')::date;
  v_aad text := nullif(regexp_replace(coalesce(p_data->>'aadhaar_number', ''), '\s', '', 'g'), '');
  v_pan text := upper(nullif(btrim(p_data->>'pan_number'), ''));
  v_pp text := upper(nullif(btrim(p_data->>'passport_number'), ''));
  v_ppi date := nullif(btrim(p_data->>'passport_issue_date'), '')::date;
  v_ppe date := nullif(btrim(p_data->>'passport_expiry_date'), '')::date;
  v_frro date := nullif(btrim(p_data->>'frro_expiry_date'), '')::date;
  v_nat text := nullif(btrim(p_data->>'nationality'), '');
  v_addr text := nullif(btrim(p_data->>'address'), '');
begin
  u := public._session(p_token);
  if p_id is null then
    insert into public.wu_customers (name, phone_number, date_of_birth, aadhaar_number, pan_number, passport_number,
        passport_issue_date, passport_expiry_date, frro_expiry_date, nationality, address)
      values (v_name, v_phone, v_dob, v_aad, v_pan, v_pp, v_ppi, v_ppe, v_frro, v_nat, v_addr)
      returning * into r;
    perform public._audit(u.id, u.display_name, 'customer_created', 'customer', r.record_number, 'Added WU customer ' || r.record_number || ' (' || r.name || ')');
  else
    update public.wu_customers set name = v_name, phone_number = v_phone, date_of_birth = v_dob, aadhaar_number = v_aad,
        pan_number = v_pan, passport_number = v_pp, passport_issue_date = v_ppi, passport_expiry_date = v_ppe,
        frro_expiry_date = v_frro, nationality = v_nat, address = v_addr, updated_at = now()
      where id = p_id returning * into r;
    if not found then raise exception 'not_found'; end if;
    perform public._audit(u.id, u.display_name, 'customer_updated', 'customer', r.record_number, 'Edited WU customer ' || r.record_number || ' (' || r.name || ')');
  end if;
  return r;
end $$;

create function public.wu_delete(p_token text, p_id uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; c public.wu_customers;
begin
  u := public._session(p_token);
  if u.role <> 'admin' then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from public.wu_customers where id = p_id returning * into c;
  if not found then raise exception 'not_found'; end if;
  perform public._audit(u.id, u.display_name, 'customer_deleted', 'customer', c.record_number, 'Deleted WU customer ' || c.record_number || ' (' || c.name || ')');
  return json_build_object('ok', true, 'id', p_id);
end $$;

-- 8. Activity log (admin only)
create function public.activity_list(p_token text, p_limit integer default 200) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; r json;
begin
  u := public._session(p_token);
  if u.role <> 'admin' then raise exception 'forbidden' using errcode = '42501'; end if;
  select coalesce(json_agg(x order by x.created_at desc), '[]'::json) into r from (
    select id, actor_name, action, entity, entity_ref, detail, created_at from public.audit_log
     order by created_at desc limit least(greatest(coalesce(p_limit, 200), 1), 500)) x;
  return r;
end $$;

-- 9. Permissions
revoke all on function public._session(text), public._admin_check(text), public._audit(uuid, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.admin_login(text, text), public.admin_verify(text), public.admin_logout(text), public.admin_list_enquiries(text),
  public.enquiry_mark_read(text, uuid, text, text), public.staff_list(text), public.staff_save(text, uuid, jsonb), public.change_password(text, text, text),
  public.wu_search(text, text), public.wu_save(text, uuid, jsonb), public.wu_delete(text, uuid), public.activity_list(text, integer)
  from public, anon, authenticated;
grant execute on function public.admin_login(text, text), public.admin_verify(text), public.admin_logout(text), public.admin_list_enquiries(text),
  public.enquiry_mark_read(text, uuid, text, text), public.staff_list(text), public.staff_save(text, uuid, jsonb), public.change_password(text, text, text),
  public.wu_search(text, text), public.wu_save(text, uuid, jsonb), public.wu_delete(text, uuid), public.activity_list(text, integer) to anon;
