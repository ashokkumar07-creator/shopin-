# Local email OTP simulator

Run `npm start` from the Shopin folder with Node.js 18+. Open http://localhost:4173 (not Live Server). Use fictional details such as Test Customer, 9000000000 and test@example.com. Click Send Email OTP and read the code in the terminal. No email, SMS, Supabase or Telegram calls are made. The code expires in five minutes, has five attempts and a 30-second resend delay. Local records reset on restart. Local admin credentials appear at startup. Do not use actual customer data or expose this simulator to a network. Stop with Ctrl+C.

For real email delivery follow AUTH-SETUP.md and test a deployed HTTPS preview. `.vercelignore` excludes the simulator.
