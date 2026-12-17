OBSA PHOTOGRAPHY — updated website source

FILES
- index.html: public website and booking form
- style.css: responsive styling
- app.js: public gallery/services, language switcher, contact form, booking + proof upload
- admin.html / admin.js: admin login and dashboard
- config.js: Supabase URL and publishable/anon key
- supabase_payment_migration.sql: adds mandatory 200 ETB booking fee + private proof storage

IMPORTANT PAYMENT RULE
The 200 ETB is a separate, non-refundable booking fee. It is NOT deducted from the package price.
A booking request is sent only after the customer uploads an image payment proof.
The booking remains pending until an admin manually verifies the payment.

SETUP
1. Upload these files to the same Vercel project/root folder. Keep the exact filenames.
2. Confirm config.js points to the intended Supabase project. The supplied config.js currently points to:
   https://mzgmekjedqzamcbryzix.supabase.co
   Run the SQL in that same project. If this is not the project used by your live website, replace the URL/key with the correct project's public URL and publishable/anon key first.
3. In the Supabase SQL Editor for that same project, run the original supabase_schema.sql you already supplied.
4. Then run supabase_payment_migration.sql.
5. Confirm an admin account exists in Authentication > Users and that its UUID has role='admin' in public.profiles. The original setup SQL includes the admin promotion command.
6. In Storage, check that gallery is public and payment-proofs is private. The migration creates/configures payment-proofs.
7. Deploy to Vercel and test a booking using a real 200 ETB payment before public launch.

ADMIN
- Sign in at /admin.html.
- Admin role is checked using public.profiles.
- Review each uploaded payment screenshot. Only click Verify 200 ETB after checking that the money was actually received.
- Then confirm the booking. Rejecting payment marks the booking cancelled.
- Gallery upload accepts multiple images and the admin list can display up to 1,000 records.

NOT YET INCLUDED
- No automatic payment gateway integration: the admin must check the transfer manually.
- No SMS/email notification or customer login/receipt delivery workflow is included in this update. A customer-facing downloadable receipt after admin approval needs a chosen delivery method (for example, email or a customer booking-status page).
- The payment account / Telebirr details were not added because the uploaded source files do not contain confirmed payment destination details. Add only after confirming which account should be displayed.
- Package management and income/expense reporting are not part of this update.
