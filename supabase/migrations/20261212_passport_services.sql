-- Passport services as their own enquiry types. Applied to the live project.
-- Government Services (Aadhaar, PAN and Others) replaces the separate Aadhaar, PAN and Other Government options on the website;
-- the older values stay valid so existing enquiries are not affected.
alter table public.customer_enquiries drop constraint if exists enquiries_service_valid;
alter table public.customer_enquiries add constraint enquiries_service_valid check (service_required in (
  'Flight Ticket Booking','Bus Ticket Booking','Train Ticket Booking',
  'Mobile Sales','Mobile Accessories','Mobile Recharge',
  'Western Union','Money Exchange',
  'Passport Services','Passport Renewal and Corrections',
  'Government Services (Aadhaar, PAN and Others)',
  'Aadhaar Card Services','PAN Card Services','Other Government Services',
  'Other'));
