# Aggregator integrations: design and status

How delivery-platform orders would flow into GULF POS, what is built, and exactly what is missing before any platform goes live.

**Honest status: nothing is connected to any real platform.** No aggregator account, credentials, or partnership exists. Everything below has been tested only with simulated payloads in the test suites. Outreach to any platform is on hold pending the owner's go-ahead.

## Architecture

```
platform webhook -> relay (order-gateway Worker) -> POS pulls over outbound HTTPS
                  -> ingestWebhook -> platform adapter -> canonical order -> POS order
POS status change -> adapter.buildStatusUpdate -> platform status endpoint (or event log)
```

- The relay (`order-gateway/`, see [online-ordering-gateway.md](online-ordering-gateway.md)) queues raw webhooks. It stores no aggregator secrets; signature verification happens inside the POS.
- One adapter per platform (`main/services/aggregators/adapters/`). Adapters are pure: they map payloads, verify webhook signatures, and describe outbound status payloads. They never touch the database or the network; the service layer (`service.ts`) owns persistence and delivery.
- Credentials are encrypted at rest (AES-256-GCM, key protected by Electron OS secure storage; `crypto.ts`).
- Every inbound payload is validated strictly: unmapped or invalid orders are refused and logged, never silently zeroed (`strictNumber`).

## Per-platform state (as coded)

| Platform | Readiness | What the owner must obtain |
|---|---|---|
| Talabat | documented (integration.talabat.com) | Partner application + NDA, per-branch vendor ID, webhook HMAC secret. Onboarding stated ~1-2 weeks when the POS is pre-integrated. |
| Keeta | documented (api-docs.mykeeta.com) | Partner credentials (client id + secret), keetaMerchantId linked via merchantOnboarding, test flow with the Keeta Test App. |
| Deliveroo | partner-portal (developers.deliveroo.com) | Developer account + approval (sandbox available), Partner API credentials, per-site webhook registration. Deliveroo does not currently operate in Kuwait. |
| Jahez | needs-partner | No public API docs; partner agreement required. Saudi-based; Kuwait availability unverified. Adapter is a stub that refuses orders. |

Adding a platform: create an adapter implementing `PlatformAdapter` (`types.ts`), register it in `adapters/index.ts`, add the relay's platform key in `order-gateway/src/core.mjs` (`PLATFORMS`), and cover mapping/signature/status in `tests/aggregators.test.ts` (47 tests currently).

## What is NOT built

- Real signature verification against any platform's live webhooks (only simulated).
- Live status delivery: for platforms without a documented status endpoint the payload is logged, not sent.
- Menu push to any platform.
- Any account, application, or agreement with any platform.

## Blocked on the owner

1. Approval to send the drafted partner applications (Talabat via integration.talabat.com; the middleware options UrbanPiper and Deliverect were also drafted). All drafts are held; nothing has been submitted to any company.
2. Legal entity name for the applications, and answers to the three integration questions already with him.
3. Any spend stays at zero: free tiers and public portals only, no card anywhere.
