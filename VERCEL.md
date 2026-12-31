# Vercel deployment

The function in api/store.js serves the storefront, admin and APIs. It uses a persistent libSQL database for shop tables and uploaded photos. The original Sites worker and its D1/R2 bindings remain available separately.

- Select a Vercel team licensed for commerce. Import this repository with the Other framework preset and use the root vercel.json.
- Connect a Turso database with TURSO_DATABASE_URL and TURSO_AUTH_TOKEN. Use a separate disposable database for testing. Never expose production secrets to untrusted previews.
- For an empty database only, run node scripts/init-vercel.mjs with the target credentials in the environment. Restore existing orders, stock, photos and settings from a verified source before opening checkout. The initialization script does not migrate data.
- Preserve MAIL_WRAP_KEY when restoring encrypted sender settings or reconfigure the sender. Verify the admin password, Gmail pairing, email delivery and any Resend configuration. Keep COD unset until inventory is confirmed. Set COD=yes for cash on delivery.
- Run node scripts/test-vercel.mjs. Verify production routing, photos, admin authorization, order history and a controlled checkout on the Vercel hostname. Test actual image uploads against hosting request limits.
- Add panchamisarees.com and www.panchamisarees.com to the verified project. Use the DNS targets Vercel supplies. Preserve MX, DKIM, SPF and other mail records at GoDaddy. Verify TLS and email after cutover.
