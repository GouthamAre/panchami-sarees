# DTDC shipment updates

The store has a receiver for shipment notifications. Live automatic tracking requires a provisioned courier feed. Continue marking delivery manually until the feed is verified.

## Request for the DTDC account manager

Please enable shipment status push notifications or tracking API access for our DTDC account. Please share the production and sandbox integration guide, authentication method, event codes for forward delivery and return-to-origin, time zone, sample payloads, retry behaviour and any IP restrictions. Can you deliver events to a custom HTTPS endpoint with a bearer token?

## Store receiver

This is the store's own event contract. Confirm compatibility or map authenticated DTDC events to this format before activation. If only polling is available, a separate API client and scheduler will be needed.

POST https://panchamisarees.com/integrations/dtdc/events

Use application/json and Authorization: Bearer <token>. Configure a unique random secret of at least 32 characters as DTDC_WEBHOOK_TOKEN in Cloudflare Workers secrets and the trusted sender. Never put secrets in the URL, repository, chat or customer-facing code. The route returns 404 until configured.

Example normalized body

    {"awb":"D12345678","status":"OUT_FOR_DELIVERY","occurredAt":"2026-10-12T10:30:00+05:30"}

Use the original event time with an explicit time zone. Send events in order. Supported values are PICKED_UP, IN_TRANSIT, DELAYED, OUT_FOR_DELIVERY, DELIVERY_ATTEMPTED, DELIVERED, RETURN_TO_ORIGIN and RETURNED_TO_ORIGIN. Only DELIVERED means delivery to the customer. Never map a return, attempted delivery or COD settlement to successful delivery.

Record the DTDC number once in Orders when shipping. The receiver matches exactly one shipment, ignores stale updates and duplicates, and rejects ambiguous matches. HTTP 409 requires checking the AWB or retrying a concurrent update. Monitor the integration for rejected events. Test with an authorized sandbox consignment before enabling production. Check the customer timeline, Orders page, Gmail queue and inbox. The delivery scan time starts the seven-day return window. Return-to-origin is distinct from customer returns and does not automatically restock or refund anything.

Run node scripts/test-multi.mjs for isolated fixture tests.
