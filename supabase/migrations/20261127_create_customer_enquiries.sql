create table public.customer_enquiries (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone_number text not null,
  email text,
  service_required text not null,
  travel_from text,
  travel_to text,
  travel_date date,
  passengers integer,
  message text,
  status text not null default 'New',
  created_at timestamptz not null default now(),
  constraint enquiries_full_name_len check (char_length(btrim(full_name)) between 2 and 100),
  constraint enquiries_phone_format check (phone_number ~ '^[0-9+()\s-]{7,20}$'),
  constraint enquiries_email_len check (email is null or (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  constraint enquiries_service_valid check (service_required in (
    'Flight Ticket Booking','Bus Ticket Booking','Train Ticket Booking',
    'Mobile Sales','Mobile Accessories','Mobile Recharge',
    'Western Union','Money Exchange','Other')),
  constraint enquiries_travel_from_len check (travel_from is null or char_length(travel_from) <= 100),
  constraint enquiries_travel_to_len check (travel_to is null or char_length(travel_to) <= 100),
  constraint enquiries_passengers_range check (passengers is null or passengers between 1 and 50),
  constraint enquiries_message_len check (message is null or char_length(message) <= 2000),
  constraint enquiries_status_valid check (status in ('New','In Progress','Resolved','Closed'))
);
comment on table public.customer_enquiries is 'Website enquiries for Al Ain Tours & Travels. Anonymous visitors may INSERT only.';
create index customer_enquiries_created_at_idx on public.customer_enquiries (created_at desc);

alter table public.customer_enquiries enable row level security;
alter table public.customer_enquiries force row level security;

revoke all on table public.customer_enquiries from anon, authenticated;
grant insert on table public.customer_enquiries to anon;

create policy "Public can submit enquiries"
  on public.customer_enquiries for insert to anon
  with check (status = 'New');
