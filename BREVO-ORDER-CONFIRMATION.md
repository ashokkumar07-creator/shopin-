# Brevo order-confirmation email setup

The admin **Accept order** action now updates the order and asks Brevo to email the customer's verified login email address. Existing Supabase Email OTP login is unchanged.

## Configure Vercel environment variables

Add these variables in Vercel → Project → Settings → Environment Variables, for Production (and Preview if you test there):

- `BREVO_API_KEY` — Brevo API v3 key (keep secret; never put it in browser JavaScript).
- `BREVO_SENDER_EMAIL` — sender address verified in your Brevo account.
- `BREVO_SENDER_NAME` — optional; defaults to `Priya Kambu Kool`.

Redeploy after adding the variables.

## Behaviour

- New orders now retain the email address from the authenticated customer session.
- When an admin changes an order status to `Success`, the backend sends one confirmation email.
- The backend records `confirmationEmailSentAt` on the order to prevent repeated sends.
- If Brevo is not configured or the send fails, the order is still confirmed and the admin sees an email-failure message. Check Vercel Function logs and Brevo sender/API settings.
- This uses the existing customer Email OTP login; it does not replace or alter OTP delivery.

## Important

Do not expose `BREVO_API_KEY` in `index.html`, frontend JavaScript, or any `VITE_` variable. Only the server-side API function reads it.
