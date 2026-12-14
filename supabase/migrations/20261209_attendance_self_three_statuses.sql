-- Everyone can mark their own attendance. Only Present, Half day and Leave can be saved.
-- Applied to the live project.
create or replace function public.attendance_mark(p_token text, p_date date, p_items jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; it jsonb; t public.admin_users; n int := 0; v_status text;
begin
  u := public._session(p_token);
  if p_date > (now() at time zone 'Asia/Kolkata')::date then raise exception 'future_date'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    select * into t from public.admin_users where id = (it->>'staff_id')::uuid;
    -- everyone can mark themselves; managers their direct reports; admins anyone
    if not found or not public._can_see_staff(u, t.id) then raise exception 'forbidden' using errcode = '42501'; end if;
    v_status := it->>'status';
    if v_status not in ('Present','Half day','Leave') then raise exception 'invalid_status'; end if;
    insert into public.attendance (staff_id, work_date, status, note, marked_by)
      values (t.id, p_date, v_status, left(nullif(btrim(it->>'note'), ''), 200), u.id)
      on conflict (staff_id, work_date) do update set status = excluded.status, note = excluded.note, marked_by = excluded.marked_by, marked_at = now();
    n := n + 1;
  end loop;
  perform public._audit(u.id, u.display_name, 'attendance_marked', 'attendance', p_date::text, 'Marked ' || n || ' for ' || p_date);
  return json_build_object('ok', true, 'count', n);
end $$;
