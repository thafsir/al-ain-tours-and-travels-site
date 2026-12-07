-- Admin portal: admin users + sessions, enquiry read/unread status, Western Union customer records.
-- All admin data is reachable ONLY through the token-checked functions below (no direct anon table access).

create extension if not exists pgcrypto with schema extensions;

-- 1. Enquiry statuses: New (just submitted) -> Unread (seen by an admin login) -> Read
alter table public.customer_enquiries drop constraint if exists enquiries_status_valid;
alter table public.customer_enquiries add constraint enquiries_status_valid
  check (status in ('New','Unread','Read','In Progress','Resolved','Closed'));

-- 2. Admin users and sessions (password stored as a bcrypt hash, sessions as a SHA-256 hash of the token)
create table public.admin_users (
  id uuid primary key default gen_random_uuid(),
  username text not null,
  password_hash text not null,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now()
);
create unique index admin_users_username_key on public.admin_users (lower(username));

create table public.admin_sessions (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.admin_users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- 3. Western Union customer records
create sequence public.wu_record_seq start 1000;

create table public.wu_customers (
  id uuid primary key default gen_random_uuid(),
  record_number text not null unique default ('WU-' || lpad(nextval('public.wu_record_seq')::text, 6, '0')),
  name text not null,
  phone_number text not null,
  date_of_birth date,
  aadhaar_number text,
  pan_number text,
  passport_number text,
  passport_issue_date date,
  passport_expiry_date date,
  frro_expiry_date date,
  nationality text,
  address text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint wu_name_len check (char_length(name) between 2 and 100),
  constraint wu_phone_format check (phone_number ~ '^[0-9+()\s-]{7,20}$'),
  constraint wu_aadhaar_format check (aadhaar_number is null or aadhaar_number ~ '^[0-9]{12}$'),
  constraint wu_pan_format check (pan_number is null or pan_number ~ '^[A-Z]{5}[0-9]{4}[A-Z]$'),
  constraint wu_passport_format check (passport_number is null or passport_number ~ '^[A-Z0-9]{6,9}$'),
  constraint wu_dob_past check (date_of_birth is null or date_of_birth <= current_date),
  constraint wu_passport_dates check (passport_issue_date is null or passport_expiry_date is null or passport_expiry_date >= passport_issue_date),
  constraint wu_nationality_len check (nationality is null or char_length(nationality) <= 80),
  constraint wu_address_len check (address is null or char_length(address) <= 500)
);
create index wu_customers_name_idx on public.wu_customers (lower(name));
create index wu_customers_phone_idx on public.wu_customers (phone_number);

-- 4. Lock the tables down: RLS on, no policies, no direct grants
alter table public.admin_users enable row level security;
alter table public.admin_sessions enable row level security;
alter table public.wu_customers enable row level security;
revoke all on table public.admin_users, public.admin_sessions, public.wu_customers from anon, authenticated;
revoke all on sequence public.wu_record_seq from anon, authenticated;

-- 5. Functions (SECURITY DEFINER; every data function validates the session token first)
create or replace function public._admin_check(p_token text) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare v_admin uuid;
begin
  select s.admin_id into v_admin from public.admin_sessions s
   where s.token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
     and s.expires_at > now();
  if v_admin is null then raise exception 'unauthorized' using errcode = '28000'; end if;
  return v_admin;
end $$;

create or replace function public.admin_login(p_username text, p_password text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; v_token text; v_exp timestamptz := now() + interval '8 hours';
begin
  select * into u from public.admin_users where lower(username) = lower(btrim(coalesce(p_username, ''))) for update;
  if not found then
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
  delete from public.admin_sessions where expires_at < now();
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.admin_sessions (admin_id, token_hash, expires_at)
    values (u.id, encode(extensions.digest(v_token, 'sha256'), 'hex'), v_exp);
  update public.customer_enquiries set status = 'Unread' where status = 'New';
  return json_build_object('ok', true, 'token', v_token, 'expires_at', v_exp, 'username', u.username);
end $$;

create or replace function public.admin_verify(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare v_admin uuid; v_name text;
begin
  select s.admin_id into v_admin from public.admin_sessions s
   where s.token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex') and s.expires_at > now();
  if v_admin is null then return json_build_object('ok', false); end if;
  select username into v_name from public.admin_users where id = v_admin;
  return json_build_object('ok', true, 'username', v_name);
end $$;

create or replace function public.admin_logout(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
begin
  delete from public.admin_sessions where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
  return json_build_object('ok', true);
end $$;

create or replace function public.admin_list_enquiries(p_token text) returns setof public.customer_enquiries
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform public._admin_check(p_token);
  update public.customer_enquiries set status = 'Unread' where status = 'New';
  return query select * from public.customer_enquiries order by created_at desc limit 500;
end $$;

create or replace function public.admin_set_enquiry_status(p_token text, p_id uuid, p_status text) returns public.customer_enquiries
language plpgsql security definer set search_path = public, extensions as $$
declare r public.customer_enquiries;
begin
  perform public._admin_check(p_token);
  if p_status not in ('Unread', 'Read') then raise exception 'invalid_status'; end if;
  update public.customer_enquiries set status = p_status where id = p_id returning * into r;
  if not found then raise exception 'not_found'; end if;
  return r;
end $$;

create or replace function public.wu_search(p_token text, p_query text) returns setof public.wu_customers
language plpgsql security definer set search_path = public, extensions as $$
declare v_q text := btrim(coalesce(p_query, '')); v_like text;
begin
  perform public._admin_check(p_token);
  if v_q = '' then
    return query select * from public.wu_customers order by created_at desc limit 25;
  end if;
  v_like := '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return query select * from public.wu_customers
    where name ilike v_like or phone_number ilike v_like or record_number ilike v_like or aadhaar_number ilike v_like
    order by created_at desc limit 50;
end $$;

create or replace function public.wu_save(p_token text, p_id uuid, p_data jsonb) returns public.wu_customers
language plpgsql security definer set search_path = public, extensions as $$
declare
  r public.wu_customers;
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
  perform public._admin_check(p_token);
  if p_id is null then
    insert into public.wu_customers (name, phone_number, date_of_birth, aadhaar_number, pan_number, passport_number,
        passport_issue_date, passport_expiry_date, frro_expiry_date, nationality, address)
      values (v_name, v_phone, v_dob, v_aad, v_pan, v_pp, v_ppi, v_ppe, v_frro, v_nat, v_addr)
      returning * into r;
  else
    update public.wu_customers set name = v_name, phone_number = v_phone, date_of_birth = v_dob, aadhaar_number = v_aad,
        pan_number = v_pan, passport_number = v_pp, passport_issue_date = v_ppi, passport_expiry_date = v_ppe,
        frro_expiry_date = v_frro, nationality = v_nat, address = v_addr, updated_at = now()
      where id = p_id returning * into r;
    if not found then raise exception 'not_found'; end if;
  end if;
  return r;
end $$;

-- 6. Execute permissions: only the public entry points are callable by the website (anon)
revoke all on function public._admin_check(text) from public, anon, authenticated;
revoke all on function public.admin_login(text, text) from public, anon, authenticated;
revoke all on function public.admin_verify(text) from public, anon, authenticated;
revoke all on function public.admin_logout(text) from public, anon, authenticated;
revoke all on function public.admin_list_enquiries(text) from public, anon, authenticated;
revoke all on function public.admin_set_enquiry_status(text, uuid, text) from public, anon, authenticated;
revoke all on function public.wu_search(text, text) from public, anon, authenticated;
revoke all on function public.wu_save(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.admin_login(text, text) to anon;
grant execute on function public.admin_verify(text) to anon;
grant execute on function public.admin_logout(text) to anon;
grant execute on function public.admin_list_enquiries(text) to anon;
grant execute on function public.admin_set_enquiry_status(text, uuid, text) to anon;
grant execute on function public.wu_search(text, text) to anon;
grant execute on function public.wu_save(text, uuid, jsonb) to anon;
