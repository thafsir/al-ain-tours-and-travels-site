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

## Configuration
Edit `js/config.js`: `supabaseUrl`, `supabaseAnonKey`, `whatsappNumber`. See `.env.example`.

## Deploy
Any static host works: Netlify (drag the folder), Vercel, Cloudflare Pages or GitHub Pages (Settings > Pages > deploy from `main`).

## To finish
- Optional: add photos in `public/images/` for the hero and service cards.
