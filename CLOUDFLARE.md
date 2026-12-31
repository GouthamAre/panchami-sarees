# Cloudflare Workers deployment

Use Wrangler 4 and Node 24 or later from the repository root. The Worker uses D1 for store records and uploaded images. Bundled images are emitted as static assets. No R2 subscription is required. Monitor D1 usage, especially when uploading large galleries.

1. Run node scripts/cloudflare.mjs and node scripts/test-cloudflare.mjs.
2. Authenticate with Wrangler and check the active account and existing D1 databases. For a new install, create panchami-store. Replace the placeholder database_id in wrangler.jsonc with the assigned database ID.
3. Apply migrations with wrangler d1 migrations apply panchami-store --remote. This only creates schema. Restore and verify existing inventory, product images, admin settings and orders separately.
4. Configure MAIL_WRAP_KEY securely. Restore the original key for an encrypted mail configuration. Verify admin access, sender credentials, Gmail pairing and recovery. Keep secrets outside Git.
5. Run wrangler deploy --dry-run and wrangler deploy. Check the workers.dev URL and verify customer and admin flows. Keep COD disabled until the catalogue and order handling are ready.
6. Copy all DNS records, including MX and sender verification records, into Cloudflare before switching nameservers at the registrar. Check DNSSEC at the registrar before changing delegation. Attach both hostnames as Worker custom domains, replacing only previous web destinations. Verify HTTPS, order tracking links and email after activation.
