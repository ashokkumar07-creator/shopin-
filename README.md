# Priya Kambu Kool — Shopin Email OTP

Customer login uses name, contact mobile and verified email. Supabase creates and verifies the OTP; Brevo delivers it through custom SMTP. Admin login, menu, order history, Telegram notifications and WhatsApp bill composer are retained.

- `npm start` runs a localhost-only simulator; the OTP appears in the terminal. No real email is sent.
- For the real site, follow `AUTH-SETUP.md` and run `auth-migration.sql` in the existing Supabase project before deployment.
- Never commit SMTP keys, admin credentials, service-role keys or customer data. Rotate any old exposed admin password.
- Customer order access uses the verified Supabase user ID. Phone numbers are not verified by email OTP.
- See `LOCAL-TEST.md` for local testing and production limitations.


## Customer shopping flow (guest browsing + login at checkout)

- The homepage, menu, product browsing, and cart are available without signing in.
- Cart contents are stored in `localStorage` (`pkk_cart_v3`) and remain available when the visitor goes to email OTP login.
- Clicking **Place Order** while signed out opens `login.html?next=checkout`.
- After successful email OTP verification, the customer returns to `index.html?checkout=1`, and the existing cart drawer opens automatically.
- Signing out no longer clears the visitor's cart.
