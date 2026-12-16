-- Aadhaar and PAN combined enquiry type. Applied to the live project. Passport Services covers new applications and renewals.
alter table public.customer_enquiries drop constraint if exists enquiries_service_valid;
alter table public.customer_enquiries add constraint enquiries_service_valid check (service_required in (
  'Flight Ticket Booking','Bus Ticket Booking','Train Ticket Booking',
  'Mobile Sales','Mobile Accessories','Mobile Recharge',
  'Western Union','Money Exchange',
  'Passport Services','Passport Renewal and Corrections',
  'Aadhaar and PAN Services','Other Government Services',
  'Government Services (Aadhaar, PAN and Others)',
  'Aadhaar Card Services','PAN Card Services',
  'Other'));
