OBSA PICTURE — Website source package

INCLUDED
- index.html: public photography website
- style.css: responsive black/gold/blue design
- app.js: public booking, contact form, gallery and services loading
- admin.html + admin.js: Supabase admin dashboard
- config.js: Supabase project URL and anon key configuration
- supabase_schema.sql: SQL tables, Row Level Security policies, gallery storage bucket

SETUP
1. Create a Supabase project.
2. Open Supabase SQL Editor and run all of supabase_schema.sql.
3. In Supabase Project Settings > API, copy Project URL and anon/public key.
4. Put those values in config.js. Do NOT put the service_role key in config.js.
5. In Supabase Authentication, create your first user.
6. Copy the user's UUID from Authentication > Users, then run the admin promotion SQL at the bottom of supabase_schema.sql (replace THE_AUTH_USER_UUID).
7. Host this folder on a static host (for example Netlify, Cloudflare Pages, or your own web server). For local testing, use a local web server rather than opening index.html as file://.
8. Visit /admin.html and sign in with the admin email/password.

SECURITY NOTES
- Admin actions are protected by Supabase Auth and database Row Level Security.
- The public site can create booking/message requests, but cannot read them.
- Only a profile whose role is admin can manage gallery/services/bookings/messages.
- Never expose the Supabase service_role key in browser code.
- Add CAPTCHA / rate limiting before public launch to reduce spam submissions.

CUSTOMIZE
- Change contact details in index.html.
- Replace the sample hero background in style.css with your own studio/wedding photo.
- Upload gallery photos from Admin Dashboard.
- This starter uses English labels; language buttons are visual placeholders and need translated copy before multilingual launch.
