-- Allow the new government service enquiries on the website form.
alter table public.customer_enquiries drop constraint if exists enquiries_service_valid;
alter table public.customer_enquiries add constraint enquiries_service_valid check (service_required in (
  'Flight Ticket Booking','Bus Ticket Booking','Train Ticket Booking',
  'Mobile Sales','Mobile Accessories','Mobile Recharge',
  'Western Union','Money Exchange',
  'Aadhaar Card Services','PAN Card Services','Other Government Services',
  'Other'));
