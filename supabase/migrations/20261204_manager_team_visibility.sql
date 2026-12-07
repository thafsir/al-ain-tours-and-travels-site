-- Managers see handler details only for enquiries handled by themselves or by their direct reports.
-- Admins see everything. Staff see none.
create or replace function public.admin_list_enquiries(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.admin_users; r json;
begin
  u := public._session(p_token);
  update public.customer_enquiries set status = 'Unread' where status = 'New';
  select coalesce(json_agg(x order by x.created_at desc), '[]'::json) into r from (
    select e.id, e.full_name, e.phone_number, e.email, e.service_required, e.travel_from, e.travel_to, e.travel_date,
           e.passengers, e.message, e.status, e.created_at,
           case when v.vis then e.read_at end as read_at,
           case when v.vis then coalesce(ru.display_name, la.staff_name) end as handled_by,
           case when v.vis then la.action end as action,
           case when v.vis then la.note end as action_note
      from public.customer_enquiries e
      left join public.admin_users ru on ru.id = e.read_by
      left join lateral (select a.action, a.note, a.staff_name from public.enquiry_actions a
                          where a.enquiry_id = e.id order by a.created_at desc limit 1) la on true
      cross join lateral (select (u.role = 'admin'
               or (u.role = 'manager' and (e.read_by = u.id or ru.manager_id = u.id))) as vis) v
     order by e.created_at desc limit 500) x;
  return r;
end $$;

create or replace function public.enquiry_mark_read(p_token text, p_id uuid, p_action text, p_note text) returns json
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
    'read_at', case when u.role in ('admin', 'manager') then now() end,
    'handled_by', case when u.role in ('admin', 'manager') then u.display_name end,
    'action', case when u.role in ('admin', 'manager') then p_action end,
    'action_note', case when u.role in ('admin', 'manager') then v_note end);
end $$;
