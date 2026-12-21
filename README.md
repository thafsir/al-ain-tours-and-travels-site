# Al Ain Tours & Travels website

Responsive business website for Al Ain Tours & Travels: flight, bus and train ticket booking, mobile sales, accessories and recharge, and Western Union / money exchange assistance. Enquiries are stored in Supabase.

## Stack
Static HTML, CSS and vanilla JavaScript (no build step), Supabase REST API for the enquiry form.

## Structure
```
index.html                 page markup, SEO, structured data
css/styles.css             design system and responsive layout
js/config.js               public Supabase URL + anon key, WhatsApp number
js/main.js                 smooth scrolling, nav, form validation, Supabase insert
public/images/             enhanced logo, favicon
supabase/migrations/       SQL for the customer_enquiries table and RLS
```

## Run locally
Open `index.html`, or serve the folder: `npx serve .` or `python3 -m http.server 8080`.

## Supabase
Run `supabase/migrations/20261127_create_customer_enquiries.sql` in the SQL editor (already applied to the connected project).
- Row Level Security is enabled and forced.
- `anon` has INSERT only (policy requires `status = 'New'`). No read, update or delete.
- CHECK constraints validate name, phone, email, service list, passengers and message length.
- Only the project URL and anon/publishable key belong in the frontend. Never use the `service_role` key.
- View enquiries in the Supabase dashboard (Table editor > customer_enquiries).

## Admin portal
- Separate pages with clean URLs (each folder has an `index.html`, so no server config is needed):
  - `/` public website
  - `/login/` admin sign in
  - `/enquiries/` customer enquiries (signed-in only)
  - `/wu-customers/` Western Union customer records (signed-in only)
  - `/staff/` staff and roles (admin; managers see their own team)
  - `/activity/` who did what (admin only)
  - `/session-expired/` shown after an idle or expired session
- Refreshing a signed-in page keeps you on it; the session lives in the browser tab (8 hours server-side, 30 minutes idle).
- WU record numbers are plain zero-padded numbers: 001, 002, ...
- Migrations: `20261201_admin_portal.sql`, `20261202_wu_record_number_format.sql`, `20261203_staff_roles_audit.sql`, `20261204_manager_team_visibility.sql` in `supabase/migrations/`
- Roles: admin (everything, deletes records, sees who handled enquiries), manager (enquiries, WU customers, own team), staff (enquiries, WU customers). See `docs/ROADMAP.md` (attendance and salary) and `docs/STAFF_REMOVAL_AND_RECOVERY.md` (removing staff, forgotten passwords).
- Managers see which enquiries were handled by their own direct reports (and by themselves), not by other teams. Staff see none of this. (admin users and sessions, enquiry statuses, `wu_customers`, and token-checked functions).
- New enquiries stay `New` until an admin signs in, then become `Unread`; the eye icon sets `Read`.
- The admin tables are locked by RLS with no direct access. The website only calls functions that check a session token (8 hour maximum, 20 minute idle expiry with a warning before sign-out, lockout after 5 failed logins).
- Create an admin (the password is stored as a bcrypt hash; never commit real credentials):
```sql
insert into public.admin_users (username, password_hash)
values ('<username>', extensions.crypt('<password>', extensions.gen_salt('bf', 10)));
-- change a password
update public.admin_users set password_hash = extensions.crypt('<new password>', extensions.gen_salt('bf', 10))
where lower(username) = lower('<username>');
```
- Customer records hold Aadhaar, PAN and passport numbers. Treat them as sensitive personal data and use a strong admin password.

## Configuration
Edit `js/config.js`: `supabaseUrl`, `supabaseAnonKey`, `whatsappNumber`. See `.env.example`.

## Deploy
Any static host works: Netlify (drag the folder), Vercel, Cloudflare Pages or GitHub Pages (Settings > Pages > deploy from `main`).

## To finish
- Optional: add photos in `public/images/` for the hero and service cards.
<!-- Last edited via Claude -->
