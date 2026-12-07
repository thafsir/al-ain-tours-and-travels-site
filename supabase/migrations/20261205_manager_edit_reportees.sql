-- Managers can edit their own direct reports (staff only). Role and reporting line stay fixed for them.
-- Admins keep full control, including creating staff.
create or replace function public.staff_save(p_token text, p_id uuid, p_data jsonb) returns json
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
  if u.role not in ('admin', 'manager') then raise exception 'forbidden' using errcode = '42501'; end if;
  if u.role = 'manager' then
    if p_id is null then raise exception 'forbidden' using errcode = '42501'; end if;
    select * into t from public.admin_users where id = p_id;
    if not found or t.role <> 'staff' or t.manager_id is distinct from u.id then raise exception 'forbidden' using errcode = '42501'; end if;
    v_role := 'staff';
    v_mgr := u.id;
  end if;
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
